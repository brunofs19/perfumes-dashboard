import { createHash } from 'node:crypto';
import { Client } from '@notionhq/client';
import { COLUNAS, EXTRAS } from './campos';
import type { Look, Opcoes, Peca, Pessoa, Posicao, Remessa, Viagem } from './tipos';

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
};
export type Fonte = keyof typeof FONTE;

/* ---------- leitura das propriedades ---------- */
const txt = (p: any): string => (p?.title ?? p?.rich_text ?? []).map((t: any) => t.plain_text).join('');
const sel = (p: any): string => p?.select?.name ?? '';
const multi = (p: any): string[] => (p?.multi_select ?? []).map((o: any) => o.name);
const arquivo = (p: any): string | null => {
  const f = p?.files?.[0];
  return f?.file?.url ?? f?.external?.url ?? null;
};
/** Os links do Notion mudam a cada hora; o caminho, sem a assinatura, só muda com o arquivo. */
const versao = (url: string | null) => url && createHash('sha1').update(url.split('?')[0]).digest('hex').slice(0, 12);

/* ---------- links das fotos (o Notion os renova a cada 1h) ---------- */
type Links = { foto: string | null; original: string | null; ate: number };
const links = new Map<string, Links>();
function guardarLinks(id: string, foto: string | null, original: string | null) {
  links.set(id.replace(/-/g, ''), { foto, original, ate: Date.now() + 45 * 60_000 });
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
  guardarLinks(pg.id, foto, original);
  return {
    id: pg.id, nome: txt(p['Nome']), dono: sel(p['Dono']), grupo: sel(p['Grupo']), categoria: sel(p['Categoria']),
    marca: sel(p['Marca']), tamanho: txt(p['Tamanho']), cores: multi(p['Cores']), tecido: multi(p['Tecido']),
    estampa: multi(p['Estampa']), estacoes: multi(p['Estações']), ocasioes: multi(p['Ocasiões']), estilos: multi(p['Estilos']),
    uso: multi(p['Uso']), subtipos: multi(p['Subtipos']), manga: sel(p['Manga']), caimento: sel(p['Caimento']), loja: txt(p['Loja']), preco: p['Preço']?.number ?? null,
    dataCompra: p['Data de compra']?.date?.start?.slice(0, 10) ?? '', impermeabilizado: p['Impermeabilizado em']?.date?.start?.slice(0, 10) ?? '', codigo: txt(p['Código do produto']), notas: txt(p['Notas']),
    status: multi(p['Status']), lavanderiaAte: p['Lavanderia até']?.date?.start?.slice(0, 10) ?? '', foto: versao(foto), original: versao(original), notionUrl: pg.url,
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
  guardarLinks(pg.id, foto, null);
  let montagem: Posicao[] = [];
  try { montagem = JSON.parse(txt(p['Montagem']) || '[]').map(([x, y, l]: number[]) => ({ x, y, l })); } catch { /* texto editado à mão: o app reposiciona */ }
  return {
    id: pg.id, nome: txt(p['Nome']), dono: sel(p['Dono']), pecas: await relacao(pg, 'Peças'), uso: sel(p['Uso']),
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
  guardarLinks(pg.id, avatar, null);
  return { id: pg.id, nome: txt(pg.properties['Nome']), avatar: versao(avatar) };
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
    estampa: de('estampa'), estacoes: de('estacoes'), ocasioes: de('ocasioes'), estilos: de('estilos'),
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

let enchendo: Promise<unknown> | null = null;
export async function linkDaFoto(id: string, qual: 'foto' | 'original'): Promise<string | null> {
  const chave = id.replace(/-/g, '');
  const valido = () => { const l = links.get(chave); return l && l.ate > Date.now() ? l : null; };
  if (!valido()) {
    // Servidor recém-iniciado: uma listagem só atende todas as fotos da tela.
    enchendo ??= Promise.all([listarPecas(), listarLooks(), listarPessoas()]).finally(() => { enchendo = null; });
    await enchendo;
  }
  return valido()?.[qual] ?? null;
}
export const esquecerLink = (id: string) => links.delete(id.replace(/-/g, ''));

export async function baixarFoto(id: string, qual: 'foto' | 'original' = 'foto'): Promise<Buffer | null> {
  const url = await linkDaFoto(id, qual);
  if (!url) return null;
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  if (!r.ok) { esquecerLink(id); throw new Error(`O Notion não entregou a foto (${r.status}).`); }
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
