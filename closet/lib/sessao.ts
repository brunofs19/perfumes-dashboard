/**
 * Uma senha para a casa (CLOSET_SENHA) ou uma para cada pessoa, com CLOSET_SENHA_2.
 * O cookie é assinado com a senha de quem entrou: trocar a senha encerra os acessos feitos com ela.
 */
export const COOKIE = 'closet';
export const DIAS = 180;

const senhaDe = (n: number) => (n === 1 ? process.env.CLOSET_SENHA : n === 2 ? process.env.CLOSET_SENHA_2?.trim() : '') || '';
export const separado = () => !!senhaDe(2);

async function assinar(senha: string, texto: string): Promise<string> {
  if (!senha) throw new Error('Falta configurar CLOSET_SENHA.');
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(`closet:${senha}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(texto)));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function igual(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export async function criarSessao(n: number) {
  const ate = String(Date.now() + DIAS * 864e5);
  return separado() ? `${n}.${ate}.${await assinar(senhaDe(n), `${n}.${ate}`)}` : `${ate}.${await assinar(senhaDe(1), ate)}`;
}
/** Qual das senhas abriu este acesso, ou 0 se ele não vale. O acesso de quando a senha era uma só não diz de quem é, e deixa de valer. */
export async function lerSessao(v: string | undefined): Promise<number> {
  const partes = (v ?? '').split('.'), sig = partes.pop() ?? '', texto = partes.join('.');
  const n = separado() ? Number(partes[0]) : 1, ate = Number(partes[separado() ? 1 : 0]);
  if (partes.length !== (separado() ? 2 : 1) || !senhaDe(n) || !sig || !(ate > Date.now())) return 0;
  return igual(sig, await assinar(senhaDe(n), texto)) ? n : 0;
}
/** De qual pessoa é a senha digitada: 1, 2 ou 0 se nenhuma. */
export async function donoDaSenha(s: string): Promise<number> {
  for (const n of [1, 2]) if (senhaDe(n) && igual(await assinar(senhaDe(n), `s:${s}`), await assinar(senhaDe(n), `s:${senhaDe(n)}`))) return n;
  return 0;
}
export const senhasIguais = () => separado() && senhaDe(1) === senhaDe(2);
