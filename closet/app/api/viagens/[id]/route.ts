import { NextResponse } from 'next/server';
import { notion, paginaDe } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const DELETE = (_: Request, { params }: { params: Promise<{ id: string }> }) => rota(async () => {
  const { id } = await params;
  await paginaDe(id, ['viagens']);
  await notion.pages.update({ page_id: id, in_trash: true });
  return NextResponse.json({ ok: true });
});
