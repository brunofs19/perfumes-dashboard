import { NextResponse } from 'next/server';
import { COOKIE, DIAS, criarSessao, donoDaSenha, senhasIguais } from '@/lib/sessao';
import { rota, ruim } from '@/lib/rota';

export const POST = (req: Request) => rota(async () => {
  if (!process.env.CLOSET_SENHA) return ruim('Falta configurar CLOSET_SENHA no servidor.', 500);
  if (senhasIguais()) return ruim('As duas senhas do closet estão iguais. Troque a CLOSET_SENHA_2 no Vercel e publique de novo.', 500);
  const { senha } = await req.json().catch(() => ({}));
  const n = typeof senha === 'string' ? await donoDaSenha(senha) : 0;
  if (!n) {
    await new Promise((r) => setTimeout(r, 800)); // freia tentativas em série
    return ruim('Senha incorreta.', 401);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await criarSessao(n), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: DIAS * 86400,
  });
  return res;
});
/** Sair: apaga o acesso deste aparelho. */
export const DELETE = () => { const res = NextResponse.json({ ok: true }); res.cookies.delete(COOKIE); return res; };
