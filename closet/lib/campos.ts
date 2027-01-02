import type { CamposPeca, Opcoes } from './tipos';

type Tipo = 'title' | 'rich_text' | 'select' | 'multi_select' | 'number' | 'date';

/** Campo do app -> coluna da tabela "Closet — Acloset" no Notion. */
export const COLUNAS: Record<keyof CamposPeca, { coluna: string; tipo: Tipo }> = {
  nome: { coluna: 'Nome', tipo: 'title' },
  dono: { coluna: 'Dono', tipo: 'select' },
  grupo: { coluna: 'Grupo', tipo: 'select' },
  categoria: { coluna: 'Categoria', tipo: 'select' },
  marca: { coluna: 'Marca', tipo: 'select' },
  tamanho: { coluna: 'Tamanho', tipo: 'rich_text' },
  cores: { coluna: 'Cores', tipo: 'multi_select' },
  tecido: { coluna: 'Tecido', tipo: 'multi_select' },
  estampa: { coluna: 'Estampa', tipo: 'multi_select' },
  estacoes: { coluna: 'Estações', tipo: 'multi_select' },
  ocasioes: { coluna: 'Ocasiões', tipo: 'multi_select' },
  estilos: { coluna: 'Estilos', tipo: 'multi_select' },
  uso: { coluna: 'Uso', tipo: 'multi_select' },
  manga: { coluna: 'Manga', tipo: 'select' },
  caimento: { coluna: 'Caimento', tipo: 'select' },
  loja: { coluna: 'Loja', tipo: 'rich_text' },
  preco: { coluna: 'Preço', tipo: 'number' },
  dataCompra: { coluna: 'Data de compra', tipo: 'date' },
  codigo: { coluna: 'Código do produto', tipo: 'rich_text' },
  impermeabilizado: { coluna: 'Impermeabilizado em', tipo: 'date' },
  notas: { coluna: 'Notas', tipo: 'rich_text' },
  usos: { coluna: 'Usos', tipo: 'number' },
  ultimoUso: { coluna: 'Último uso', tipo: 'date' },
};

/** Opções que ainda não existem na tabela, somadas às que já estão lá. */
export const EXTRAS: Partial<Opcoes> = {
  grupo: ['Parte de cima', 'Calça', 'Saia', 'Vestido', 'Agasalho', 'Sapato', 'Bolsa', 'Chapéu', 'Joias', 'Outros itens'],
  categoria: [
    'Blusa', 'Vestido', 'Macacão', 'Saia', 'Legging', 'Casaco', 'Terno', 'Pijama', 'Meia', 'Salto', 'Sapatilha',
    'Chinelo', 'Bolsa', 'Mochila', 'Carteira', 'Óculos/óculos de sol', 'Relógio', 'Boné', 'Chapéu', 'Colar', 'Brinco',
    'Anel', 'Pulseira', 'Broche', 'Gravata', 'Lenço', 'Cachecol', 'Cinto', 'Luvas',
  ],
  tecido: ['Viscose', 'Modal', 'Ouro', 'Prata', 'Aço', 'Titânio', 'Acetato', 'Borracha'],
  estampa: ['Risca De Giz', 'Pied De Poule', 'Príncipe De Gales', 'Camuflado', 'Paisley', 'Degradê'],
  estacoes: ['Verão', 'Outono', 'Inverno', 'Primavera'],
};

export const texto = (v: unknown, max = 1900) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** O Notion não aceita vírgula em nome de opção, e limita a 100 caracteres. */
export const opcao = (v: unknown) => texto(v).replace(/,/g, ' ').replace(/\s+/g, ' ').slice(0, 100);

export function dataValida(v: unknown): string {
  const s = texto(v);
  const d = new Date(`${s}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+d) && d.toISOString().startsWith(s) ? s : '';
}

/** Aceita só campos conhecidos, no tipo certo. Usado para o formulário e para a resposta da IA. */
export function limparCampos(bruto: unknown): Partial<CamposPeca> {
  const r: Record<string, unknown> = {};
  if (!bruto || typeof bruto !== 'object') return r;
  for (const [campo, { tipo }] of Object.entries(COLUNAS)) {
    if (!(campo in bruto)) continue;
    const v = (bruto as Record<string, unknown>)[campo];
    if (tipo === 'multi_select') r[campo] = Array.isArray(v) ? [...new Set(v.map(opcao).filter(Boolean))].slice(0, 20) : [];
    else if (tipo === 'number') r[campo] = typeof v === 'number' && isFinite(v) && v >= 0 ? v : null;
    else if (tipo === 'date') r[campo] = dataValida(v);
    else if (tipo === 'select') r[campo] = opcao(v);
    else r[campo] = texto(v);
  }
  return r as Partial<CamposPeca>;
}

export function paraNotion(campos: Partial<CamposPeca>): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const [campo, v] of Object.entries(campos)) {
    const c = COLUNAS[campo as keyof CamposPeca];
    if (!c) continue;
    if (c.tipo === 'title') p[c.coluna] = { title: [{ text: { content: (v as string) || 'Sem nome' } }] };
    if (c.tipo === 'rich_text') p[c.coluna] = { rich_text: v ? [{ text: { content: v as string } }] : [] };
    if (c.tipo === 'select') p[c.coluna] = { select: v ? { name: v as string } : null };
    if (c.tipo === 'multi_select') p[c.coluna] = { multi_select: (v as string[]).map((name) => ({ name })) };
    if (c.tipo === 'number') p[c.coluna] = { number: v as number | null };
    if (c.tipo === 'date') p[c.coluna] = { date: v ? { start: v as string } : null };
  }
  return p;
}

/** O Notion limita cada trecho de texto a 2000 caracteres. */
export const textoNotion = (v: string) => ({
  rich_text: (v.match(/[\s\S]{1,1900}/g) ?? []).slice(0, 50).map((content) => ({ text: { content } })),
});
export const ids = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && /^[0-9a-f-]{32,36}$/i.test(x)))].slice(0, 100) : [];
export const relacaoNotion = (v: string[]) => ({ relation: v.map((id) => ({ id })) });
export const tituloNotion = (v: string) => ({ title: [{ text: { content: v } }] });
export const selectNotion = (v: string) => ({ select: v ? { name: v } : null });
