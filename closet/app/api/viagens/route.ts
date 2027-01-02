import { NextResponse } from 'next/server';
import { acesso, paginaMinha } from '@/lib/acesso';
import { dataValida, ids, opcao, relacaoNotion, selectNotion, texto, textoNotion, tituloNotion } from '@/lib/campos';
import { FONTE, lerViagem, notion } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 60;
/** Cria ou atualiza. Grava só o que foi enviado. */
export const POST = (req: Request) => rota(async () => {
  const d = await req.json();
  const props: any = {};
  if (!d.id || 'nome' in d) props.Nome = tituloNotion(texto(d.nome, 200) || texto(d.destino, 200) || 'Viagem');
  const { eu } = await acesso();
  if (eu || 'dono' in d) props.Dono = selectNotion(opcao(eu || d.dono));
  if ('destino' in d) props.Destino = textoNotion(texto(d.destino));
  if ('programacao' in d) props['Programação'] = textoNotion(texto(d.programacao));
  if ('ida' in d) {
    const ida = dataValida(d.ida), volta = dataValida(d.volta);
    if (ida && volta && volta < ida) return ruim('A volta está antes da ida.');
    props['Período'] = { date: ida ? { start: ida, ...(volta ? { end: volta } : {}) } : null };
  }
  if ('pecas' in d) props['Peças'] = relacaoNotion(ids(d.pecas));
  if ('naMala' in d) props['Já na mala'] = relacaoNotion(ids(d.naMala));
  if (Array.isArray(d.checklist)) {
    props.Checklist = textoNotion(d.checklist.slice(0, 100)
      .map((i: any) => `[${i?.ok ? 'x' : ' '}] ${texto(i?.texto, 150).replace(/\s+/g, ' ')}`).filter((l: string) => l.length > 4).join('\n'));
  }
  if (d.id) await paginaMinha(d.id, 'viagens');
  const pg = d.id
    ? await notion.pages.update({ page_id: d.id, properties: props })
    : await notion.pages.create({ parent: { type: 'data_source_id', data_source_id: FONTE.viagens }, properties: props });
  return NextResponse.json(await lerViagem(pg));
});
