import { NextResponse } from 'next/server';
import { ids, texto } from '@/lib/campos';
import { sugerirLooks } from '@/lib/gemini';
import { listarPecas, listarPessoas } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';
import { USOS, disponivel, usosDe } from '@/lib/uso';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const d = await req.json();
  const uso = String(d.uso);
  if (!(USOS as readonly string[]).includes(uso)) return ruim('Escolha Academia, Trabalho ou Lazer.');
  const [todas, pessoas] = await Promise.all([listarPecas(), listarPessoas()]);
  const fixas = ids(d.fixas);
  const presas = todas.filter((p) => fixas.includes(p.id));
  const errada = presas.find((p) => !usosDe(p).includes(uso));
  if (errada) return ruim(`"${errada.nome}" não é uma peça de ${uso}. Tire essa peça ou mude o uso.`);
  const estacao = texto(d.estacao, 20);
  // A separação por uso é feita aqui: a IA só recebe peças do uso pedido, então não tem como misturar.
  const base = todas.filter((p) => fixas.includes(p.id) || (
    (p.dono || pessoas[0]?.nome) === d.dono && disponivel(p) && usosDe(p).includes(uso)
    && (!estacao || !p.estacoes.length || p.estacoes.includes(estacao))));
  if (base.length < 2) return ruim(`Há poucas peças de ${uso}${estacao ? ` para ${estacao}` : ''} disponíveis para montar um look.`);
  const looks = await sugerirLooks(base, presas.map((p) => p.id), uso, estacao, texto(d.pedido, 300));
  if (!looks.length) return ruim('A IA não achou uma boa combinação. Tente outra estação ou menos peças fixas.', 502);
  return NextResponse.json({ looks });
});
