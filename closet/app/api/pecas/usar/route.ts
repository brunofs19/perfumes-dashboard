import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { dataValida, ids } from '@/lib/campos';
import { contarUsos } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';
import type { Contagem, Peca } from '@/lib/tipos';

export const maxDuration = 60;
/** Soma um uso em cada peça, uma vez por dia. Com `voltar`, põe o contador como estava antes. */
export const POST = (req: Request) => rota(async () => {
  const d = await req.json(), q = await acesso();
  const propria = (p: Peca) => { if (!q.minha(p)) throw new Error('Este item é de outra pessoa.'); return p; };
  if (Array.isArray(d.voltar)) {
    const antes = new Map((d.voltar as Contagem[]).map((c) => [c.id, c]));
    return NextResponse.json({ pecas: await contarUsos(ids([...antes.keys()]).slice(0, 20), (p) => {
      const c = antes.get(propria(p).id);
      return c ? { usos: Math.max(0, Math.round(Number(c.usos) || 0)), ultimoUso: dataValida(c.ultimoUso) } : null;
    }) });
  }
  const pecas = ids(d.pecas).slice(0, 20), dia = dataValida(d.dia);
  if (!pecas.length || !dia) return ruim('Escolha a peça e o dia.');
  return NextResponse.json({ pecas: await contarUsos(pecas, (p) => (propria(p).ultimoUso === dia ? null : { usos: p.usos + 1, ultimoUso: dia })) });
});
