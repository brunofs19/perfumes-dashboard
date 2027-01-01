/** Senha única da casa. O cookie é assinado com a própria senha: trocar a senha encerra todos os acessos. */
export const COOKIE = 'closet';
export const DIAS = 180;

async function assinar(texto: string): Promise<string> {
  const senha = process.env.CLOSET_SENHA;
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
export async function criarSessao() {
  const ate = String(Date.now() + DIAS * 864e5);
  return `${ate}.${await assinar(ate)}`;
}
export async function sessaoValida(v: string | undefined) {
  const [ate, sig] = (v ?? '').split('.');
  if (!process.env.CLOSET_SENHA || !ate || !sig || !(Number(ate) > Date.now())) return false;
  return igual(sig, await assinar(ate));
}
export async function senhaCerta(s: string) {
  return !!process.env.CLOSET_SENHA && igual(await assinar(`s:${s}`), await assinar(`s:${process.env.CLOSET_SENHA}`));
}
