import { createHash } from 'node:crypto';
import { Client } from '@notionhq/client';
import { COLUNAS, EXTRAS } from './campos';
import { usoAtual } from './uso';
import type { Contagem, Links, Look, Opcoes, Peca, Perfume, Pessoa, Relogio, Posicao, Remessa, Viagem } from './tipos';

export const notion = new Client({
  auth: process.env.NOTION_TOKEN,
  ...(process.env.NOTION_BASE_URL ? { baseUrl: process.env.NOTION_BASE_URL } : {}),
});

export const FONTE = {
  pecas: process.env.NOTION_PECAS || '4486db3a-b3d0-81f9-b114-000b5a6adb45',
  looks: process.env.NOTION_LOOKS || '4486db3a-b3d0-8167-abcf-000b78869abd',
  pessoas: process.env.NOTION_PESSOAS || '4486db3a-b3d0-8189-90c5-000b6e928608',
  viagens: process.env.NOTION_VIAGENS || '4486db3a-b3d0-81d1-a43c-000b6f6e9df9',
  lavanderia: process.env.NOTION_LAVANDERIA || '4486db3a-b3d0-8145-94e5-000b5e8d7b50',
  relogios: process.env.NOTION_RELOGIOS || 'ab192a9d-3ef2-44f5-b8ad-5caec6a6feff',
  perfumes: process.env.NOTION_PERFUMES || '7d7154ab-1d9a-45e0-83e0-5035c739dc6b',
};
export type Fonte = keyof typeof FONTE;

/* ---------- leitura das propriedades ---------- */
const txt = (p: any): string => (p?.title ?? p?.rich_text ?? []).map((t: any) => t.plain_text).join('');
const sel = (p: any): string => p?.select?.name ?? '';
const multi = (p: any): string[] => (p?.multi_select ?? []).map((o: any) => o.name);
const arquivo = (p: any): string | null => {
  const f = p?.files?.[0];
  const url: string | null = f?.file?.url ?? f?.external?.url ?? null;
  // Foto no Drive: a miniatura passa por um desvio; este é o endereço final, com o arquivo no caminho.
  const drive = url?.match(/^https:\/\/drive\.google\.com\/thumbnail\?(?:.*&)?id=([\w-]+)/);
  return drive ? `https://lh3.googleusercontent.com/d/${drive[1]}=w2000` : url;
};
/** Os links do Notion mudam a cada hora; o caminho, sem a assinatura, só muda com o arquivo. */
const versao = (url: string | null) => url && createHash('sha1').update(url.split('?')[0]).digest('hex').slice(0, 12);

/* ---------- links das fotos (o Notion os renova a cada 1h) ---------- */
const links = new Map<string, Links & { ate: number }>();
function guardarLinks(id: string, foto: string | null, original: string | null): Links {
  links.set(id.replace(/-/g, ''), { foto, original, ate: Date.now() + 45 * 60_000 });
  return { foto, original };
}

async function paginas(fonte: Fonte, sorts?: any[]): Promise<any[]> {
  const tudo: any[] = [];
  let cursor: string | undefined;
  do {
    const r: any = await notion.dataSources.query({
      data_source_id: FONTE[fonte], page_size: 100, start_cursor: cursor, ...(sorts ? { sorts } : {}),
    });
    tudo.push(...r.results);
    cursor = r.next_cursor ?? undefined;
  } while (cursor);
  return tudo;
}

export function lerPeca(pg: any): Peca {
  const p = pg.properties;
  const foto = arquivo(p['Foto']);
  const original = arquivo(p['Foto original']);
  return {
    links: guardarLinks(pg.id, foto, original), id: pg.id, nome: txt(p['Nome']), dono: sel(p['Dono']), grupo: sel(p['Grupo']), categoria: sel(p['Categoria']),
    marca: sel(p['Marca']), tamanho: txt(p['Tamanho']), cores: multi(p['Cores']), tecido: multi(p['Tecido']),
    estampa: multi(p['Estampa']), estacoes: multi(p['Estações']), estilos: multi(p['Estilos']),
    uso: multi(p['Uso']), subtipos: multi(p['Subtipos']), manga: sel(p['Manga']), caimento: sel(p['Caimento']), loja: txt(p['Loja']), preco: p['Preço']?.number ?? null,
    dataCompra: p['Data de compra']?.date?.start?.slice(0, 10) ?? '', impermeabilizado: p['Impermeabilizado em']?.date?.start?.slice(0, 10) ?? '', codigo: txt(p['Código do produto']), notas: txt(p['Notas']),
    usos: p['Usos']?.number ?? 0, ultimoUso: p['Último uso']?.date?.start?.slice(0, 10) ?? '', status: multi(p['Status']), lavanderiaAte: p['Lavanderia até']?.date?.start?.slice(0, 10) ?? '', foto: versao(foto), original: versao(original), notionUrl: pg.url,
  };
}

/** O Notion só devolve as 25 primeiras ligações junto da página; o resto vem à parte. */
async function relacao(pg: any, nome: string): Promise<string[]> {
  const p = pg.properties[nome];
  if (!p?.has_more) return (p?.relation ?? []).map((r: any) => r.id);
  const tudo: string[] = [];
  let cursor: string | undefined;
  do {
    const r: any = await notion.pages.properties.retrieve({ page_id: pg.id, property_id: p.id, page_size: 100, start_cursor: cursor });
    tudo.push(...r.results.map((x: any) => x.relation.id));
    cursor = r.next_cursor ?? undefined;
  } while (cursor);
  return tudo;
}

export async function lerLook(pg: any): Promise<Look> {
  const p = pg.properties;
  const foto = arquivo(p['Foto no avatar']);
  let montagem: Posicao[] = [];
  try { montagem = JSON.parse(txt(p['Montagem']) || '[]').map(([x, y, l]: number[]) => ({ x, y, l })); } catch { /* texto editado à mão: o app reposiciona */ }
  return {
    links: guardarLinks(pg.id, foto, null), id: pg.id, nome: txt(p['Nome']), dono: sel(p['Dono']), pecas: await relacao(pg, 'Peças'), uso: usoAtual(sel(p['Uso'])),
    montagem, foto: versao(foto), notionUrl: pg.url,
  };
}

/** Checklist legível no Notion: uma linha por item, "[x] feito" ou "[ ] a fazer". */
export async function lerViagem(pg: any): Promise<Viagem> {
  const p = pg.properties;
  return {
    id: pg.id, nome: txt(p['Nome']), dono: sel(p['Dono']), destino: txt(p['Destino']), ida: p['Período']?.date?.start?.slice(0, 10) ?? '',
    volta: p['Período']?.date?.end?.slice(0, 10) ?? '', programacao: txt(p['Programação']),
    pecas: await relacao(pg, 'Peças'), naMala: await relacao(pg, 'Já na mala'),
    checklist: txt(p['Checklist']).split('\n').map((l) => l.trim()).filter(Boolean)
      .map((l) => ({ ok: /^\[x\]/i.test(l), texto: l.replace(/^\[[ x]?\]\s*/i, '') })),
    notionUrl: pg.url,
  };
}

export async function lerRemessa(pg: any): Promise<Remessa> {
  const p = pg.properties;
  return {
    id: pg.id, nome: txt(p['Nome']), situacao: sel(p['Situação']), enviado: p['Enviado em']?.date?.start?.slice(0, 10) ?? '',
    previsao: p['Previsão']?.date?.start?.slice(0, 10) ?? '', pecas: await relacao(pg, 'Peças'), devolvidas: await relacao(pg, 'Devolvidas'),
    avulsas: txt(p['Não cadastradas']).split('\n').filter(Boolean), valor: p['Valor da nota']?.number ?? null,
    conferencia: txt(p['Conferência']), temNota: !!arquivo(p['Nota']), notionUrl: pg.url,
  };
}

export function lerPessoa(pg: any): Pessoa {
  const avatar = arquivo(pg.properties['Avatar']);
  return { links: guardarLinks(pg.id, avatar, null), id: pg.id, nome: txt(pg.properties['Nome']), avatar: versao(avatar) };
}

/** As opções dessas duas tabelas começam com um desenho, como "🟢 Coleção". Na tela vai só o texto. */
const limpo = (s: string) => s.replace(/^[^\p{L}\p{N}]+/u, '').replace(/ — /g, ', ');
const dia = (p: any): string => p?.date?.start?.slice(0, 10) ?? '';
const site = (p: any): string => (/^https?:\/\//i.test(p?.url ?? '') ? p.url : '');
const NIVEIS: Record<string, number> = { Cheio: 1, '3/4': 0.75, '1/2': 0.5, '1/4': 0.25, Vazio: 0 };

function lerRelogio(pg: any): Relogio {
  const p = pg.properties, foto = arquivo(p['Foto']);
  return {
    links: guardarLinks(pg.id, foto, null), id: pg.id, dono: sel(p['Dono']), modelo: txt(p['Modelo']), marca: txt(p['Marca']), referencia: txt(p['Referência']),
    estilo: limpo(sel(p['Estilo'])), mostrador: txt(p['Cor do Dial']), tamanho: p['Tamanho Caixa (mm)']?.number ?? null, material: sel(p['Material da Caixa']),
    movimento: sel(p['Movimento']), pulseiras: txt(p['Pulseiras']), status: limpo(sel(p['Status'])), estado: sel(p['Estado Relógio']),
    compra: dia(p['Data Compra']), garantia: dia(p['Garantia até']), revisao: dia(p['Revisão Recomendada']),
    pago: p['Valor Pago BRL']?.number ?? null, pagoUSD: p['Valor Pago USD']?.number ?? null, novo: p['Preço Novo BRL']?.number ?? null, novoUSD: p['Preço Novo USD']?.number ?? null,
    usadoUSD: p['Preço Usado USD']?.number ?? null, faixa: txt(p['Range Chrono24']), decisao: sel(p['Tendência Venda']), analise: txt(p['Tendência Venda Análise']),
    nota: p['Nota Fiscal']?.url ?? '', manual: site(p['Manual']), site: site(p['URL Fabricante']), documentos: txt(p['Documentos']), observacoes: txt(p['Observações']),
    foto: versao(foto), notionUrl: pg.url,
  };
}

function lerPerfume(pg: any): Perfume {
  const p = pg.properties, foto = arquivo(p['Foto']);
  return {
    links: guardarLinks(pg.id, foto, null), id: pg.id, dono: sel(p['Dono']), nome: txt(p['Nome']), marca: txt(p['Marca']), categoria: sel(p['Categoria']), concentracao: sel(p['Concentração']),
    familia: multi(p['Família Olfativa']), notas: txt(p['Notas principais']), periodo: limpo(sel(p['Período'])), ocasiao: multi(p['Ocasião']).map(limpo), estilo: limpo(sel(p['Estilo'])),
    genero: limpo(sel(p['Gênero'])), nivel: NIVEIS[limpo(sel(p['Nível']))] ?? null, tamanho: txt(p['Tamanho']), avaliacao: limpo(sel(p['Avaliação'])), testado: limpo(sel(p['Testado'])),
    compra: dia(p['Data Compra']), pago: txt(p['Valor Pago']), precoUSD: p['Preço USD']?.number ?? null, pais: limpo(txt(p['País'])), indicado: txt(p['Indicado por']),
    observacoes: txt(p['Observações']), status: limpo(sel(p['Status'])), prioridade: limpo(sel(p['Prioridade'])), site: site(p['URL Fabricante']) || site(p['URL']),
    foto: versao(foto), notionUrl: pg.url,
  };
}

/** Relógios e perfumes vêm de tabelas que já existiam. Se o Notion não deixar ler uma delas, o resto do closet abre do mesmo jeito. */
export async function listarColecoes(): Promise<{ relogios: Relogio[]; perfumes: Perfume[]; semAcesso: string[] }> {
  const semAcesso: string[] = [];
  const ler = async <T,>(fonte: Fonte, nome: string, f: (pg: any) => T, ordem: string[]): Promise<T[]> => {
    try { return (await paginas(fonte, ordem.map((property) => ({ property, direction: 'ascending' })))).map(f); }
    catch (e) { console.error(`tabela de ${nome}:`, (e as any)?.code ?? e); semAcesso.push(nome); return []; }
  };
  const [relogios, perfumes] = await Promise.all([ler('relogios', 'relógios', lerRelogio, ['Marca', 'Modelo']), ler('perfumes', 'perfumes', lerPerfume, ['Marca', 'Nome'])]);
  return { relogios, perfumes, semAcesso };
}

const recentes = [{ timestamp: 'created_time', direction: 'descending' }];
export const listarPecas = async () => (await paginas('pecas', recentes)).map(lerPeca);
export const listarLooks = async () => Promise.all((await paginas('looks', recentes)).map(lerLook));
export const listarViagens = async () => Promise.all((await paginas('viagens', recentes)).map(lerViagem));
export const listarRemessas = async () => Promise.all((await paginas('lavanderia', recentes)).map(lerRemessa));
export const listarPessoas = async () =>
  (await paginas('pessoas', [{ timestamp: 'created_time', direction: 'ascending' }])).map(lerPessoa).filter((p) => p.nome);

export async function lerOpcoes(): Promise<Opcoes> {
  const ds: any = await notion.dataSources.retrieve({ data_source_id: FONTE.pecas });
  const de = (campo: keyof Opcoes) => {
    const p = ds.properties[COLUNAS[campo].coluna];
    const nomes: string[] = (p?.select ?? p?.multi_select)?.options?.map((o: any) => o.name) ?? [];
    return [...new Set([...nomes, ...(EXTRAS[campo] ?? [])])];
  };
  return {
    grupo: de('grupo'), categoria: de('categoria'), marca: de('marca'), cores: de('cores'), tecido: de('tecido'),
    estampa: de('estampa'), estacoes: de('estacoes'), estilos: de('estilos'),
    manga: de('manga'), caimento: de('caimento'),
  };
}

/** Garante que o id pedido é de uma página das tabelas do app, não de outra página do Notion. */
export async function paginaDe(id: string, fontes: Fonte[]): Promise<any> {
  const pg: any = await notion.pages.retrieve({ page_id: id });
  const pai = String(pg.parent?.data_source_id ?? '').replace(/-/g, '');
  if (!fontes.some((f) => FONTE[f].replace(/-/g, '') === pai)) throw new Error('Item não pertence ao closet.');
  return pg;
}

/** Consulta só a página da foto pedida: reler as tabelas inteiras a cada foto estoura o limite do Notion. */
async function linkDaFoto(id: string, qual: keyof Links): Promise<string | null> {
  const chave = id.replace(/-/g, '');
  const l = links.get(chave);
  if (l && l.ate > Date.now()) return l[qual];
  const pg = await paginaDe(id, ['pecas', 'looks', 'pessoas', 'relogios', 'perfumes']);
  const p = pg.properties;
  return guardarLinks(pg.id, arquivo(p['Foto'] ?? p['Foto no avatar'] ?? p['Avatar']), arquivo(p['Foto original']))[qual];
}

/** Só aceita endereços de arquivos do Notion, e do Google, onde estão as fotos de relógios e perfumes, para o servidor não buscar qualquer coisa que peçam. */
function linkDoNotion(u: string | null): string | null {
  try {
    const x = new URL(u ?? '');
    const teste = process.env.NOTION_BASE_URL && x.origin === new URL(process.env.NOTION_BASE_URL).origin;
    return teste || (x.protocol === 'https:' && /(^|\.)(lh3\.googleusercontent\.com|amazonaws\.com|notion\.so|notion-static\.com|notionusercontent\.com)$/.test(x.hostname)) ? x.href : null;
  } catch { return null; }
}

const buscar = (url: string) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
export async function baixarFoto(id: string, qual: keyof Links = 'foto', link: string | null = null): Promise<Buffer | null> {
  const direto = linkDoNotion(link);
  if (direto) {
    const r = await buscar(direto);
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    links.delete(id.replace(/-/g, '')); // venceu: pede um link novo
  }
  const url = await linkDaFoto(id, qual);
  if (!url) return null;
  const r = await buscar(url);
  if (!r.ok) { links.delete(id.replace(/-/g, '')); throw new Error(`O Notion não entregou a foto (${r.status}).`); }
  return Buffer.from(await r.arrayBuffer());
}

export async function enviarFoto(img: Buffer, nome: string) {
  const filename = `${nome}.webp`;
  const up = await notion.fileUploads.create({ mode: 'single_part', filename, content_type: 'image/webp' });
  await notion.fileUploads.send({
    file_upload_id: up.id,
    file: { filename, data: new Blob([new Uint8Array(img)], { type: 'image/webp' }) },
  });
  return { files: [{ type: 'file_upload', name: filename, file_upload: { id: up.id } }] };
}

/** A coluna "Custo por uso" é uma conta, preço dividido pelos usos, e precisa ser refeita quando um dos dois muda. */
export const custoPorUso = (preco: number | null, usos: number) => ({ number: preco != null && usos > 0 ? Math.round((preco / usos) * 100) / 100 : null });
/** Muda o contador de cada peça. Em sequência, pelo limite do Notion. */
export async function contarUsos(pecas: string[], novo: (p: Peca) => Omit<Contagem, 'id'> | null) {
  const r: Peca[] = [];
  for (const id of pecas) {
    const atual = lerPeca(await paginaDe(id, ['pecas'])), c = novo(atual);
    r.push(!c ? atual : lerPeca(await notion.pages.update({ page_id: id, properties: {
      Usos: { number: c.usos }, 'Último uso': { date: c.ultimoUso ? { start: c.ultimoUso } : null }, 'Custo por uso': custoPorUso(atual.preco, c.usos),
    } as any })));
  }
  return r;
}

/** Liga ou desliga "Na lavanderia" nas peças, sem mexer nos outros status. Em sequência, pelo limite do Notion. */
export async function marcarLavanderia(pecas: string[], dentro: boolean, ate = '') {
  const r: Peca[] = [];
  for (const id of pecas) {
    const atual = lerPeca(await paginaDe(id, ['pecas']));
    const status = atual.status.filter((s) => s !== 'Na lavanderia').concat(dentro ? ['Na lavanderia'] : []);
    r.push(lerPeca(await notion.pages.update({ page_id: id, properties: {
      Status: { multi_select: status.map((name) => ({ name })) }, 'Lavanderia até': { date: dentro && ate ? { start: ate } : null },
    } as any })));
  }
  return r;
}
