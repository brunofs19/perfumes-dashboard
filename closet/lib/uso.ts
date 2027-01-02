import type { Peca } from './tipos';

/** Para que a peça serve, na ordem em que aparece na tela. */
export const USOS = ['Trabalho', 'Academia', 'Lazer', 'Viagem', 'Casa', 'Praia', 'Festa', 'Casual'] as const;
type Uso = (typeof USOS)[number];
export const ehUso = (u: unknown): u is Uso => (USOS as readonly unknown[]).includes(u);

/** O que cada uso quer dizer, para o Claude separar as peças e montar os looks do mesmo jeito que a tela. */
export const SENTIDO: Record<Uso, string> = {
  Trabalho: 'escritório e reunião',
  Academia: 'treino, só com roupa e tênis técnicos',
  Lazer: 'passeio, almoço e encontro',
  Viagem: 'avião e estrada, com conforto e camadas fáceis de tirar',
  Casa: 'ficar em casa, com conforto; o calçado é opcional',
  Praia: 'praia e piscina, com roupa de banho ou short leve embaixo e chinelo ou sandália',
  Festa: 'evento e jantar especial, mais arrumado',
  Casual: 'dia a dia, sem ocasião marcada',
};

const TREINO = /esportiva|corrida|legging|tênis esportivos|agasalho esportivo/i;
const BANHO = /praia|banho|sunga|biqu[ií]ni|mai[oô]/i;
const ACESSORIO = /relógio|óculos|boné|chapéu|gorro|pulseira|mochila|meia/i;
/** Uso que cada ocasião da tabela indica. */
const DA_OCASIAO: Record<string, Uso[]> = {
  Trabalho: ['Trabalho'], Formal: ['Trabalho'], Casual: ['Lazer', 'Casual'], Encontro: ['Lazer'], Viagem: ['Viagem'],
  Casa: ['Casa'], Praia: ['Praia'], Festa: ['Festa'], Especial: ['Festa'],
};

/**
 * Para que a peça serve. Vale o que estiver na coluna Uso; sem isso, deduz pelas ocasiões.
 * Roupa de treino fica só em Academia e roupa de banho só em Praia, mesmo que também estejam marcadas como casuais.
 * Peça com jeito de esportiva que a pessoa marcou para outras ocasiões, e não para esporte, segue a marcação.
 */
export function usosDe(p: Pick<Peca, 'uso' | 'ocasioes' | 'categoria' | 'subtipos'>): string[] {
  const marcado = p.uso.filter(ehUso);
  if (marcado.length) return marcado;
  const tipo = `${p.categoria} ${p.subtipos.join(' ')}`, acessorio = ACESSORIO.test(p.categoria), esporte = p.ocasioes.includes('Esporte');
  const r = new Set(p.ocasioes.flatMap((o) => DA_OCASIAO[o] ?? []));
  if (!acessorio && (esporte || !r.size) && (TREINO.test(tipo) || (esporte && !r.size))) return ['Academia'];
  if (!acessorio && BANHO.test(tipo)) return ['Praia'];
  if (acessorio && esporte) r.add('Academia');
  return r.size ? USOS.filter((u) => r.has(u)) : ['Lazer', 'Casual'];
}

export const disponivel = (p: Peca) => !p.status.some((s) => s === 'Na lavanderia' || s === 'Arquivado' || s === 'Fora das sugestões');
export const relogio = (p: Pick<Peca, 'categoria'>) => /rel[óo]gio/i.test(p.categoria);

/** Calçados e jaquetas têm controle de impermeabilização. */
export const impermeabiliza = (p: { grupo: string; categoria: string }) =>
  /sapato|calçado/i.test(p.grupo) || /jaqueta|casaco(?!s? de moletom)|parka|corta-vento|tênis|sapato|bota|sandália|salto|sapatilha|chinelo/i.test(p.categoria);
