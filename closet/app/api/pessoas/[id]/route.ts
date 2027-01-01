import { NextResponse } from 'next/server';
import { lerImagem, paraWebp } from '@/lib/imagem';
import { enviarFoto, lerPessoa, notion, paginaDe } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

type C = { params: Promise<{ id: string }> };
const gravar = async (id: string, files: unknown) =>
  NextResponse.json(lerPessoa(await notion.pages.update({ page_id: id, properties: { Avatar: files } as any })));

export const PUT = (req: Request, { params }: C) => rota(async () => {
  const { id } = await params;
  await paginaDe(id, ['pessoas']);
  const foto = await lerImagem((await req.formData()).get('foto'));
  if (!foto) return ruim('Falta a foto.');
  return gravar(id, await enviarFoto(await paraWebp(foto), 'avatar'));
});
export const DELETE = (_: Request, { params }: C) => rota(async () => {
  const { id } = await params;
  await paginaDe(id, ['pessoas']);
  return gravar(id, { files: [] });
});
