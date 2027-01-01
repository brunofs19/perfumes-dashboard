import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, sessaoValida } from './lib/sessao';

export async function middleware(req: NextRequest) {
  if (await sessaoValida(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/')) return NextResponse.json({ erro: 'Entre de novo no closet.' }, { status: 401 });
  return NextResponse.redirect(new URL('/entrar', req.url));
}
export const config = {
  matcher: ['/((?!entrar|api/entrar|_next/static|_next/image|icone-|sw.js|apple-icon|manifest.webmanifest|favicon).*)'],
};
