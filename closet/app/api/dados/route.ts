import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { colecoesDe } from '@/lib/colecoes';
import { lerOpcoes, listarColecoes, listarLooks, listarPecas, listarPessoas, listarRemessas, listarViagens } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export const GET = () => rota(async () => {
  const [q, pecas, looks, pessoas, viagens, remessas, opcoes, colecoes] = await Promise.all([acesso(), listarPecas(), listarLooks(), listarPessoas(), listarViagens(), listarRemessas(), lerOpcoes(), listarColecoes()]);
  return NextResponse.json({
    eu: q.eu, primeiro: q.primeiro, cabePessoa: !q.eu || pessoas.length < 2,
    pecas: q.ver(pecas), // as do outro servem à busca e à lavanderia, que é da casa
    looks: looks.filter(q.minha), viagens: viagens.filter(q.minha), pessoas: pessoas.filter((p) => q.minha({ dono: p.nome })), remessas, opcoes,
    ...colecoesDe(colecoes, pessoas.map((p) => p.nome), q.eu),
  });
});
