import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { lerOpcoes, listarLooks, listarPecas, listarPessoas, listarRemessas, listarViagens } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export const GET = () => rota(async () => {
  const [q, pecas, looks, pessoas, viagens, remessas, opcoes] = await Promise.all([acesso(), listarPecas(), listarLooks(), listarPessoas(), listarViagens(), listarRemessas(), lerOpcoes()]);
  return NextResponse.json({
    eu: q.eu, primeiro: q.primeiro, cabePessoa: !q.eu || pessoas.length < 2,
    pecas: q.ver(pecas), // as do outro servem à busca e à lavanderia, que é da casa
    looks: looks.filter(q.minha), viagens: viagens.filter(q.minha), pessoas: pessoas.filter((p) => q.minha({ dono: p.nome })), remessas, opcoes,
  });
});
