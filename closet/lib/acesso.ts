import { cookies } from 'next/headers';
import { listarPessoas, paginaDe } from './notion';
import { COOKIE, lerSessao, separado } from './sessao';
import type { Peca } from './tipos';

/** Os nomes mudam raramente: não vale uma consulta ao Notion a cada pedido. */
let guardado: { nomes: string[]; ate: number } | null = null;
async function nomes(): Promise<string[]> {
  if (guardado && guardado.ate > Date.now()) return guardado.nomes;
  const n = (await listarPessoas()).map((p) => p.nome);
  guardado = n.length > 1 ? { nomes: n, ate: Date.now() + 5 * 60_000 } : null;
  return n;
}

export type Acesso = { eu: string; primeiro: string; minha: (x: { dono: string }) => boolean; para: (dono: unknown) => string; ver: (ps: Peca[]) => Peca[] };
/**
 * De quem é o acesso. Com uma senha só, `eu` é vazio e a casa vê tudo.
 * Com CLOSET_SENHA_2, cada senha vê só o que é seu: CLOSET_SENHA é da primeira pessoa cadastrada e CLOSET_SENHA_2, da segunda.
 */
export async function acesso(): Promise<Acesso> {
  const n = await lerSessao((await cookies()).get(COOKIE)?.value);
  if (!n) throw new Error('Entre de novo no closet.');
  const lista = await nomes(), primeiro = lista[0] ?? '', eu = separado() ? lista[n - 1] ?? '' : '';
  if (separado() && !eu) throw new Error('Esta senha ainda não tem dono. Entre com a primeira senha e cadastre a pessoa em Avatar.');
  const minha = (x: { dono: string }) => !eu || (x.dono || primeiro) === eu; // peça antiga, sem dono, é da primeira pessoa
  return {
    eu, primeiro, minha,
    para: (dono) => eu || String(dono ?? ''),
    // A peça do outro aparece na busca e na lavanderia, só para consulta: sem preço, notas nem contagem de usos.
    ver: (ps) => ps.map((p) => (minha(p) ? p : { ...p, preco: null, dataCompra: '', notas: '', usos: 0, ultimoUso: '' })),
  };
}

/** A página pedida, se for de quem está no app. */
export async function paginaMinha(id: string, fonte: 'pecas' | 'looks' | 'viagens' | 'pessoas') {
  const [pg, q] = await Promise.all([paginaDe(id, [fonte]), acesso()]), p = pg.properties;
  const dono = fonte === 'pessoas' ? (p.Nome?.title ?? []).map((t: any) => t.plain_text).join('') : p.Dono?.select?.name ?? '';
  if (!q.minha({ dono })) throw new Error('Este item é de outra pessoa.');
  return pg;
}
