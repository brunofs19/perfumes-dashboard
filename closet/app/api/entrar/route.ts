import { NextResponse } from 'next/server';
import { COOKIE, DIAS, criarSessao, senhaCerta } from '@/lib/sessao';
import { rota, ruim } from '@/lib/rota';

export const POST = (req: Request) => rota(async () => {
  if (!process.env.CLOSET_SENHA) return ruim('Falta configurar CLOSET_SENHA no servidor.', 500);
  const { senha } = await req.json().catch(() => ({}));
  if (typeof senha !== 'string' || !(await senhaCerta(senha))) {
    await new Promise((r) => setTimeout(r, 800)); // freia tentativas em série
    return ruim('Senha incorreta.', 401);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await criarSessao(), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: DIAS * 86400,
  });
  return res;
});
