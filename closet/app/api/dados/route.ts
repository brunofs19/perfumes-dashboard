import { NextResponse } from 'next/server';
import { lerOpcoes, listarLooks, listarPecas, listarPessoas, listarRemessas, listarViagens } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export const GET = () => rota(async () => {
  const [pecas, looks, pessoas, viagens, remessas, opcoes] = await Promise.all([listarPecas(), listarLooks(), listarPessoas(), listarViagens(), listarRemessas(), lerOpcoes()]);
  return NextResponse.json({ pecas, looks, pessoas, viagens, remessas, opcoes });
});
