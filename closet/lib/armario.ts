import type { Lugar } from './recorte';
import type { Peca, Perfume, Relogio } from './tipos';

/**
 * Como cada peça fica guardada e de que tamanho aparece. Medidas em centímetros: `topo` é a distância do teto do vão
 * até a peça, `vaga` o espaço dela no varão ou na prateleira, `alto` até onde ela desce.
 */
export type Jeito = { onde: 'cabide' | 'pinca' | 'apoio' | 'gaveta'; lugar: Lugar; topo: number; escala: number; vaga: number; alto: number };

/** `cheio`: quanto da altura do quadro a peça costuma ocupar (short é largo e baixo; calça ocupa tudo). */
const pendura = (onde: 'cabide' | 'pinca', topo: number, escala: number, vaga: number, cheio = 1): Jeito => ({ onde, lugar: 'cabide', topo, escala, vaga, alto: topo + 78.3 * escala * cheio + 3 });
const apoia = (escala: number, vaga: number): Jeito => ({ onde: 'apoio', lugar: 'apoio', topo: 0, escala, vaga, alto: 0 });
const guarda = (lugar: Lugar): Jeito => ({ onde: 'gaveta', lugar, topo: 0, escala: 1, vaga: 0, alto: 0 });

const NO_CABIDE = /agasalho|parte de cima|vestido/i;
const SEM_GOLA = /camiseta(?! polo)|regata|tric[ôo]|su[ée]ter|moletom|blusa|cropped|vestido/i;

export function jeitoDe(p: Pick<Peca, 'categoria' | 'grupo'>): Jeito {
  const t = p.categoria || p.grupo, e = (r: RegExp) => r.test(t);
  // O grupo vale mais que o nome: "Camisa de flanela" não é anel, "Jaqueta cargo" não é calça.
  if (!NO_CABIDE.test(p.grupo)) {
    if (e(/[óo]culos|cinto|pulseira|carteira|broche/i)) return guarda('nicho-largo');
    if (/joias/i.test(p.grupo) || e(/rel[óo]gio|colar|brinco|anel|gravata|len[çc]o|cachecol|luva|meia|cueca|calcinha|suti|lingerie/i)) return guarda('nicho');
    if (/chap[ée]u/i.test(p.grupo) || e(/bon[ée]|chap[ée]u|gorro/i)) return apoia(0.86, 38);
    if (/sapato|bolsa/i.test(p.grupo) || e(/sapato|t[êe]nis|bota|sand[áa]lia|chinelo|salto|sapatilha|mocassim|bolsa|mochila/i)) return apoia(1, 45);
    if (e(/praia|banho|sunga|biqu[ií]ni|mai[ôo]/i)) return pendura('pinca', 14.6, 0.68, 44, 0.8);
    if (e(/short|bermuda/i)) return pendura('pinca', 14.6, 0.76, 48, 0.8);
    if (/saia/i.test(p.grupo) || e(/saia/i)) return pendura('pinca', 14.6, 0.86, 46);
    if (/cal[çc]a/i.test(p.grupo) || e(/cal[çc]a|legging|jeans/i)) return pendura('pinca', 14.6, 1.2, 46);
  }
  const topo = e(SEM_GOLA) ? 12 : 11;
  if (e(/macac/i)) return pendura('cabide', topo, 1.48, 46);
  if (/vestido/i.test(p.grupo) || e(/vestido|robe|roup[ãa]o/i)) return pendura('cabide', topo, 1.4, 44);
  if (e(/parka|sobretudo|trench|casaco(?!s? de moletom)/i)) return pendura('cabide', topo, 1.14, 50);
  if (e(/blazer|terno|palet/i)) return pendura('cabide', topo, 1.05, 47);
  if (e(/colete|regata|cropped/i)) return pendura('cabide', topo, 0.9, 43);
  return pendura('cabide', topo, 1, 47);
}

/** Alturas de vão que existem em 3D (app/armario/vao-*.webp). Cada trilho usa a menor em que as peças cabem. */
const ALTURAS = [66, 94, 112, 130];
export const alturaDoVao = (js: Jeito[]) => { const a = Math.max(0, ...js.map((j) => j.alto)); return ALTURAS.find((h) => h >= a) ?? 130; };

/** Tom de cada cor da tabela, na ordem do varão: do claro ao escuro, passando pelas cores. Vale a primeira linha que servir. */
const CORES: [RegExp, string][] = [
  [/branc/i, '#ffffff'], [/off|creme|marfim|gelo/i, '#f3ecdd'], [/bege|areia|nude/i, '#d9c3a3'], [/c[áa]qui/i, '#b59f78'],
  [/camelo|caramelo|castanho(?!.*escur)/i, '#b07a45'], [/marrom(?!.*escur)/i, '#70462b'], [/marrom|castanho|caf[ée]|chocolate/i, '#40261a'],
  [/terracota|ferrugem/i, '#a9512f'], [/coral|salm/i, '#f4897b'], [/laranja/i, '#ec7a26'], [/amarel|mostarda/i, '#f0c93a'], [/dourad|ouro/i, 'linear-gradient(135deg, #f6e3a4, #b9892f 60%, #e6c777)'],
  [/menta|verde.*(clar|[áa]gua)/i, '#a9d3b0'], [/azeitona|militar|oliva(?!.*escur)/i, '#7d7b3c'], [/oliva/i, '#474623'], [/verde(?!.*azul)/i, '#35794a'], [/verde|petr[óo]leo/i, '#17696b'],
  [/turquesa|ciano/i, '#2fbfd0'], [/azul.*clar|celeste/i, '#a8c6e6'], [/azul(?!.*(escur|marinho))/i, '#3566a8'], [/azul|marinho/i, '#1d2a4a'],
  [/lil|lavanda/i, '#b9a4d3'], [/rox|violeta/i, '#6b3f94'], [/rosa|pink/i, '#eda3b6'], [/vermelh/i, '#c4262c'], [/borgonha|vinho|bord/i, '#6a1b2d'],
  [/prat/i, 'linear-gradient(135deg, #fafbfc, #969aa0 60%, #dcdfe2)'], [/cinza(?!.*escur)/i, '#bcbec1'], [/cinza|grafite|chumbo/i, '#55565a'], [/pret/i, '#17171a'],
];
const posCor = (c = '') => { const i = CORES.findIndex(([r]) => r.test(c)); return i < 0 ? CORES.length : i; };
export const porTom = (a: string, b: string) => posCor(a) - posCor(b);
export const tomDe = (c: string) => CORES[posCor(c)]?.[1] ?? 'conic-gradient(#b3262b, #e2b93b, #3d7a4e, #3566a8, #6b4a8c, #b3262b)';
export const porCor = (a: Peca, b: Peca) => porTom(a.cores[0], b.cores[0]) || a.marca.localeCompare(b.marca);

/** A tabela tem tipos com dois nomes, como "Óculos/óculos de sol", e nomes como "Bloco De Cores". Na tela vão "Óculos" e "Bloco de Cores". */
export const curto = (t: string) => t.split('/')[0].replace(/ De /g, ' de ');
const plural = (w: string) => (/[sx]$/i.test(w) ? w : /^blazer$/i.test(w) ? `${w}s` : /m$/i.test(w) ? w.replace(/m$/i, 'ns') : /al$/i.test(w) ? w.replace(/l$/i, 'is') : /[rz]$/i.test(w) ? `${w}es` : `${w}s`);
/** "Camiseta polo" vira "Camisetas polo"; "Calça social", "Calças sociais". */
const noPlural = (t: string) => curto(t).split(' ').map((w, i) => (i ? w.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase()) : w))
  .map((w, i) => (!i || /^(comprid[ao]|curt[ao]|long[ao]|social|formal|casual|esportiv[ao])$/i.test(w) ? plural(w) : w)).join(' ');
/** Título de um vão dividido: "Calças sociais, jeans e cargo". */
function varios(tipos: string[]) {
  const t = tipos.map(noPlural), um = t[0].split(' ')[0];
  const r = t.map((x, i) => (i && x.startsWith(`${um} `) ? x.slice(um.length + 1) : i ? x[0].toLowerCase() + x.slice(1) : x));
  const todos = r.length > 1 ? `${r.slice(0, -1).join(', ')} e ${r.at(-1)}` : r[0];
  return todos.length <= 34 ? todos : `${r.slice(0, 2).join(', ')} e mais`;
}

const ORDEM = ['Agasalho', 'Parte de cima', 'Vestido', 'Calça', 'Saia', 'Sapato', 'Bolsa', 'Chapéu', 'Joias', 'Outros itens'];
const posGrupo = (g: string) => ORDEM.indexOf(g) + 1 || 50;
const juntar = (pecas: Peca[], chaves: (p: Peca) => string[]) => {
  const m = new Map<string, Peca[]>();
  for (const p of pecas) for (const k of chaves(p)) { const x = m.get(k); if (x) x.push(p); else m.set(k, [p]); }
  return [...m];
};

export type Vao = { chave: string; titulo: string; pecas: Peca[]; gaveta?: boolean; relogios?: Relogio[]; perfumes?: Perfume[] };
export const quantos = (v: Vao) => v.pecas.length + (v.relogios?.length ?? 0) + (v.perfumes?.length ?? 0);
/** Tipo com menos peças que isto divide o vão com os vizinhos do mesmo grupo. */
const VAO_PROPRIO = 10;

/** O armário arrumado por tipo: cabides em cima, prateleiras no meio, gavetas embaixo. No vão, as peças vão do claro ao escuro. */
export function vaosPorTipo(pecas: Peca[]): Vao[] {
  const ONDE = ['cabide', 'pinca', 'apoio', 'gaveta'], r: (Vao & { pos: number })[] = [];
  for (const [f, ps] of juntar(pecas, (p) => [`${p.grupo}|${jeitoDe(p).onde}`])) {
    const [grupo, onde] = f.split('|'), pos = Math.max(0, ONDE.indexOf(onde) - 1) * 1000 + posGrupo(grupo) * 10 + ONDE.indexOf(onde);
    const tipos = juntar([...ps].sort(porCor), (p) => [p.categoria || grupo || 'Sem tipo']).sort(([, a], [, b]) => b.length - a.length);
    const proprios = tipos.filter(([, x]) => onde === 'gaveta' || x.length >= VAO_PROPRIO || tipos.length === 1), resto = tipos.filter((t) => !proprios.includes(t));
    for (const [t, x] of proprios) r.push({ chave: `${f}|${t}`, titulo: noPlural(t), pecas: x, gaveta: onde === 'gaveta', pos });
    if (resto.length) r.push({ chave: `${f}|resto`, titulo: proprios.length || resto.length < 3 || !grupo ? varios(resto.map(([t]) => t)) : noPlural(grupo), pecas: resto.flatMap(([, x]) => x), pos });
  }
  return r.sort((a, b) => a.pos - b.pos);
}

/** O armário arrumado por outra coisa (cor, marca, estação…). Cada vão guarda de tudo um pouco. */
export function vaosPor(pecas: Peca[], chaves: (p: Peca) => string[]): Vao[] {
  const FIM = 'Sem classificação';
  return juntar(pecas, (p) => { const k = chaves(p).filter(Boolean); return k.length ? k : [FIM]; })
    .sort(([a, x], [b, y]) => Number(a === FIM) - Number(b === FIM) || y.length - x.length)
    .map(([k, x]) => ({ chave: k, titulo: k, pecas: [...x].sort((a, b) => posGrupo(a.grupo) - posGrupo(b.grupo) || porCor(a, b)) }));
}

/** As duas últimas gavetas: relógios, junto com as peças do tipo relógio que não têm ficha própria, e perfumes. */
export function comColecoes(vaos: Vao[], relogios: Relogio[], perfumes: Perfume[]): Vao[] {
  const semFicha = vaos.filter((v) => v.gaveta && v.pecas.every((p) => /rel[óo]gio/i.test(p.categoria))), r = vaos.filter((v) => !semFicha.includes(v)), soltos = semFicha.flatMap((v) => v.pecas);
  if (relogios.length || soltos.length) r.push({ chave: 'relogios', titulo: 'Relógios', pecas: soltos, gaveta: true, relogios });
  if (perfumes.length) r.push({ chave: 'perfumes', titulo: 'Perfumes', pecas: [], gaveta: true, perfumes });
  return r;
}
