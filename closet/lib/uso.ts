import type { Peca } from './tipos';

export const USOS = ['Academia', 'Trabalho', 'Lazer'] as const;

const TREINO = /esportiva|corrida|legging|tênis esportivos|agasalho esportivo/i;
const ACESSORIO = /relógio|óculos|boné|chapéu|gorro|pulseira|mochila|meia/i;
const LAZER = ['Casual', 'Encontro', 'Viagem', 'Festa', 'Especial', 'Praia', 'Casa'];

/**
 * Para que a peça serve. Vale o que estiver na coluna Uso; sem isso, deduz pelas ocasiões.
 * Roupa de treino fica só em Academia, mesmo que também esteja marcada como casual.
 */
export function usosDe(p: Pick<Peca, 'uso' | 'ocasioes' | 'categoria' | 'subtipos'>): string[] {
  const marcado = p.uso.filter((u) => (USOS as readonly string[]).includes(u));
  if (marcado.length) return marcado;
  const oc = new Set(p.ocasioes);
  const trabalho = oc.has('Trabalho') || oc.has('Formal');
  const lazer = LAZER.some((o) => oc.has(o));
  const acessorio = ACESSORIO.test(p.categoria);
  if (!acessorio && (TREINO.test(`${p.categoria} ${p.subtipos.join(' ')}`) || (oc.has('Esporte') && !trabalho && !lazer))) return ['Academia'];
  const r = [acessorio && oc.has('Esporte') && 'Academia', trabalho && 'Trabalho', lazer && 'Lazer'].filter((x): x is string => !!x);
  return r.length ? r : ['Lazer'];
}

/** Usos que todas as peças têm em comum. Vazio quer dizer que o look mistura usos. */
export const usosEmComum = (pecas: Peca[]) => USOS.filter((u) => pecas.every((p) => usosDe(p).includes(u)));
export const disponivel = (p: Peca) => !p.status.some((s) => s === 'Na lavanderia' || s === 'Arquivado' || s === 'Fora das sugestões');

/** Calçados e jaquetas têm controle de impermeabilização. */
export const impermeabiliza = (p: { grupo: string; categoria: string }) =>
  /sapato|calçado/i.test(p.grupo) || /jaqueta|casaco(?!s? de moletom)|parka|corta-vento|tênis|sapato|bota|sandália|salto|sapatilha|chinelo/i.test(p.categoria);
