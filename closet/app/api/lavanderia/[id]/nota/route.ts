import { NextResponse } from 'next/server';
import { textoNotion } from '@/lib/campos';
import { conferirNota } from '@/lib/claude';
import { lerImagem, paraIA, paraWebp } from '@/lib/imagem';
import { enviarFoto, lerPeca, lerRemessa, notion, paginaDe } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 120;
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) => rota(async () => {
  const { id } = await params;
  const r = await lerRemessa(await paginaDe(id, ['lavanderia']));
  const nota = await lerImagem((await req.formData()).get('nota'));
  if (!nota) return ruim('Falta a foto da nota.');
  const nomes: string[] = [];
  for (const p of r.pecas) nomes.push(lerPeca(await paginaDe(p, ['pecas'])).nome);
  const c = await conferirNota(await paraIA(nota, 2400), [...nomes, ...r.avulsas]);
  const pg = await notion.pages.update({
    page_id: id,
    properties: {
      Nota: await enviarFoto(await paraWebp(nota, 2400, 85), 'nota'), 'Valor da nota': { number: c.total }, 'Conferência': textoNotion(c.texto),
      ...(c.previsao && !r.previsao ? { 'Previsão': { date: { start: c.previsao } } } : {}),
    } as any,
  });
  return NextResponse.json({ remessa: await lerRemessa(pg), pecas: [] });
});
