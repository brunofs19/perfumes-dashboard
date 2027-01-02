import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { ids, texto } from '@/lib/campos';
import { sugerirLooks } from '@/lib/claude';
import { listarPecas } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';
import { disponivel, ehUso, usosDe } from '@/lib/uso';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const d = await req.json();
  const uso = d.uso;
  if (!ehUso(uso)) return ruim('Escolha o uso do look.');
  const [todas, q] = await Promise.all([listarPecas(), acesso()]);
  const fixas = ids(d.fixas);
  const presas = todas.filter((p) => fixas.includes(p.id) && q.minha(p));
  const errada = presas.find((p) => !usosDe(p).includes(uso));
  if (errada) return ruim(`"${errada.nome}" não serve para o uso ${uso}. Tire essa peça ou mude o uso.`);
  const estacao = texto(d.estacao, 20);
  // A separação por uso é feita aqui: a IA só recebe peças do uso pedido, então não tem como misturar.
  const base = todas.filter((p) => presas.includes(p) || (
    (p.dono || q.primeiro) === q.para(d.dono) && disponivel(p) && usosDe(p).includes(uso)
    && (!estacao || !p.estacoes.length || p.estacoes.includes(estacao))));
  if (base.length < 2) return ruim(`Há poucas peças disponíveis para o uso ${uso}${estacao ? ` na estação ${estacao}` : ''}.`);
  const looks = await sugerirLooks(base, presas.map((p) => p.id), uso, estacao, texto(d.pedido, 300));
  if (!looks.length) return ruim('A IA não achou uma boa combinação. Tente outra estação ou menos peças fixas.', 502);
  return NextResponse.json({ looks });
});
