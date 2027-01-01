import { NextResponse } from 'next/server';
import { ids, textoNotion } from '@/lib/campos';
import { USOS } from '@/lib/uso';
import { lerImagem, paraWebp } from '@/lib/imagem';
import { FONTE, enviarFoto, lerLook, notion, paginaDe } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 60;
export const POST = (req: Request) => rota(async () => {
  const fd = await req.formData();
  const d = JSON.parse(String(fd.get('dados') ?? '{}'));
  const pecas: string[] = ids(d.pecas).slice(0, 20);
  if (!pecas.length) return ruim('Escolha ao menos uma peça.');
  const foto = await lerImagem(fd.get('foto'));
  const nome = String(d.nome || 'Look').trim().slice(0, 200);
  const dono = String(d.dono ?? '').replace(/,/g, ' ').trim().slice(0, 100);
  const props: any = {
    Nome: { title: [{ text: { content: nome } }] },
    Dono: { select: dono ? { name: dono } : null },
    'Peças': { relation: pecas.map((id) => ({ id })) },
    Uso: { select: (USOS as readonly string[]).includes(d.uso) ? { name: d.uso } : null },
    Montagem: textoNotion(JSON.stringify((Array.isArray(d.montagem) ? d.montagem : []).slice(0, 20)
      .map((m: any) => [m?.x, m?.y, m?.l].map((n) => Math.round(Number(n) || 0))))),
  };
  if (foto) props['Foto no avatar'] = await enviarFoto(await paraWebp(foto, 2048, 90), 'look');
  let pg;
  if (d.id) {
    await paginaDe(d.id, ['looks']);
    if (!foto && d.tirarFoto) props['Foto no avatar'] = { files: [] };
    pg = await notion.pages.update({ page_id: d.id, properties: props });
  } else pg = await notion.pages.create({ parent: { type: 'data_source_id', data_source_id: FONTE.looks }, properties: props });
  return NextResponse.json(await lerLook(pg));
});
