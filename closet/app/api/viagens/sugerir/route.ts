import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { dataValida, texto } from '@/lib/campos';
import { sugerirMala } from '@/lib/claude';
import { listarPecas } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';
import { disponivel } from '@/lib/uso';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const d = await req.json();
  const v = { destino: texto(d.destino, 200), ida: dataValida(d.ida), volta: dataValida(d.volta), programacao: texto(d.programacao, 800) };
  if (!v.destino || !v.ida) return ruim('Preencha o destino e a data de ida para eu montar a mala.');
  const [todas, q] = await Promise.all([listarPecas(), acesso()]);
  const base = todas.filter((p) => (p.dono || q.primeiro) === q.para(d.dono) && disponivel(p));
  if (!base.length) return ruim('Não há peças disponíveis para essa pessoa.');
  return NextResponse.json(await sugerirMala(base, v));
});
