import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { ids } from '@/lib/campos';
import { marcarLavanderia } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const maxDuration = 60;
/** Peças marcadas como na lavanderia que não estão em nenhuma remessa do app. */
export const POST = (req: Request) => rota(async () =>
  NextResponse.json({ pecas: (await acesso()).ver(await marcarLavanderia(ids((await req.json()).pecas).slice(0, 60), false)) }));
