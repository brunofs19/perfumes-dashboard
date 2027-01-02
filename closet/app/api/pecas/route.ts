import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { limparCampos, paraNotion } from '@/lib/campos';
import { lerImagem, paraGuardar, paraWebp } from '@/lib/imagem';
import { FONTE, enviarFoto, lerPeca, notion } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 60;
export const POST = (req: Request) => rota(async () => {
  const fd = await req.formData();
  const original = await lerImagem(fd.get('original'));
  const tratada = await lerImagem(fd.get('tratada'));
  if (!original) return ruim('Falta a foto da peça.');
  const campos = limparCampos(JSON.parse(String(fd.get('campos') ?? '{}')));
  campos.dono = (await acesso()).para(campos.dono);
  const props = paraNotion(campos);
  props['Foto original'] = await enviarFoto(await paraGuardar(original), 'original');
  props['Foto'] = await enviarFoto(await paraWebp(tratada ?? original, 2048, 90), 'foto');
  props['Adicionado em'] = { date: { start: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) } };
  const pg = await notion.pages.create({ parent: { type: 'data_source_id', data_source_id: FONTE.pecas }, properties: props as any });
  return NextResponse.json(lerPeca(pg), { status: 201 });
});
