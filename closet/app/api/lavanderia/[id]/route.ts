import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { ids, relacaoNotion, selectNotion } from '@/lib/campos';
import { lerRemessa, marcarLavanderia, notion, paginaDe } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const maxDuration = 120;
/** Marca o que voltou. Quando todas as peças voltam, a remessa fica como devolvida. */
export const PATCH = (req: Request, { params }: { params: Promise<{ id: string }> }) => rota(async () => {
  const { id } = await params;
  const r = await lerRemessa(await paginaDe(id, ['lavanderia']));
  const d = await req.json();
  const voltou = ids(d.devolvidas).filter((x) => r.pecas.includes(x));
  const novas = voltou.filter((x) => !r.devolvidas.includes(x));
  const desfeitas = r.devolvidas.filter((x) => !voltou.includes(x));
  const pecas = [...(await marcarLavanderia(novas, false)), ...(await marcarLavanderia(desfeitas, true, r.previsao))];
  const fim = d.encerrar === true || (r.pecas.length > 0 && voltou.length === r.pecas.length && !r.avulsas.length);
  const pg = await notion.pages.update({
    page_id: id, properties: { Devolvidas: relacaoNotion(voltou), 'Situação': selectNotion(fim ? 'Devolvida' : 'Na lavanderia') } as any,
  });
  return NextResponse.json({ remessa: await lerRemessa(pg), pecas: (await acesso()).ver(pecas) });
});
