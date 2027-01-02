import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { FONTE, lerPessoa, listarPessoas, notion } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const POST = (req: Request) => rota(async () => {
  const nome = String((await req.json()).nome ?? '').replace(/,/g, ' ').trim().slice(0, 60);
  if (!nome) return ruim('Escreva o nome.');
  const [q, pessoas] = await Promise.all([acesso(), listarPessoas()]);
  if (q.eu && pessoas.length > 1) return ruim('O closet já tem as duas pessoas que têm senha.');
  if (pessoas.some((p) => p.nome.toLowerCase() === nome.toLowerCase())) return ruim('Essa pessoa já está no closet.');
  const pg = await notion.pages.create({
    parent: { type: 'data_source_id', data_source_id: FONTE.pessoas }, properties: { Nome: { title: [{ text: { content: nome } }] } },
  });
  return NextResponse.json(lerPessoa(pg), { status: 201 });
});
