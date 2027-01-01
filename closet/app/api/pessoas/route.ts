import { NextResponse } from 'next/server';
import { FONTE, lerPessoa, listarPessoas, notion } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const POST = (req: Request) => rota(async () => {
  const nome = String((await req.json()).nome ?? '').replace(/,/g, ' ').trim().slice(0, 60);
  if (!nome) return ruim('Escreva o nome.');
  if ((await listarPessoas()).some((p) => p.nome.toLowerCase() === nome.toLowerCase())) return ruim('Essa pessoa já está no closet.');
  const pg = await notion.pages.create({
    parent: { type: 'data_source_id', data_source_id: FONTE.pessoas }, properties: { Nome: { title: [{ text: { content: nome } }] } },
  });
  return NextResponse.json(lerPessoa(pg), { status: 201 });
});
