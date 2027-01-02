import type { Peca } from './tipos';

/** Para que a peça serve, na ordem em que aparece na tela. */
export const USOS = ['Trabalho', 'Academia', 'Viagem', 'Praia', 'Festa', 'Casual'] as const;
type Uso = (typeof USOS)[number];
export const ehUso = (u: unknown): u is Uso => (USOS as readonly unknown[]).includes(u);
/** Usos que já existiram e o que vale no lugar deles. */
const ANTIGO: Record<string, Uso> = { Lazer: 'Casual', Casa: 'Casual' };
export const usoAtual = (u: string): Uso | '' => (ehUso(u) ? u : ANTIGO[u] ?? '');

/** O que cada uso quer dizer, para o Claude separar as peças e montar os looks do mesmo jeito que a tela. */
export const SENTIDO: Record<Uso, string> = {
  Trabalho: 'escritório e reunião',
  Academia: 'treino, só com roupa e tênis técnicos',
  Viagem: 'avião e estrada, com conforto e camadas fáceis de tirar',
  Praia: 'praia e piscina, com roupa de banho ou short leve embaixo e chinelo ou sandália',
  Festa: 'evento e jantar especial, mais arrumado',
  Casual: 'dia a dia, passeio, almoço e encontro',
};

const TREINO = /esportiva|corrida|legging|tênis esportivos|agasalho esportivo/i;
const BANHO = /praia|banho|sunga|biqu[ií]ni|mai[oô]/i;
const ACESSORIO = /relógio|óculos|boné|chapéu|gorro|pulseira|mochila|meia/i;

/**
 * Para que a peça serve. Vale o que estiver na coluna Uso, que aceita vários.
 * Peça sem uso marcado: roupa de treino é Academia, roupa de banho é Praia e o resto é Casual.
 */
export function usosDe(p: Pick<Peca, 'uso' | 'categoria' | 'subtipos'>): string[] {
  const marcado = new Set(p.uso.map(usoAtual));
  const r = USOS.filter((u) => marcado.has(u));
  if (r.length) return r;
  const tipo = `${p.categoria} ${p.subtipos.join(' ')}`;
  if (ACESSORIO.test(p.categoria)) return ['Casual'];
  return TREINO.test(tipo) ? ['Academia'] : BANHO.test(tipo) ? ['Praia'] : ['Casual'];
}

export const disponivel = (p: Peca) => !p.status.some((s) => s === 'Na lavanderia' || s === 'Arquivado' || s === 'Fora das sugestões');
export const relogio = (p: Pick<Peca, 'categoria'>) => /rel[óo]gio/i.test(p.categoria);

/** Calçados e jaquetas têm controle de impermeabilização. */
export const impermeabiliza = (p: { grupo: string; categoria: string }) =>
  /sapato|calçado/i.test(p.grupo) || /jaqueta|casaco(?!s? de moletom)|parka|corta-vento|tênis|sapato|bota|sandália|salto|sapatilha|chinelo/i.test(p.categoria);
