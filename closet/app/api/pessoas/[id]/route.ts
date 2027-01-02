import { NextResponse } from 'next/server';
import { paginaMinha } from '@/lib/acesso';
import { lerImagem, paraWebp } from '@/lib/imagem';
import { enviarFoto, lerPessoa, notion } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

type C = { params: Promise<{ id: string }> };
const gravar = async (id: string, files: unknown) =>
  NextResponse.json(lerPessoa(await notion.pages.update({ page_id: id, properties: { Avatar: files } as any })));

export const PUT = (req: Request, { params }: C) => rota(async () => {
  const { id } = await params;
  await paginaMinha(id, 'pessoas');
  const foto = await lerImagem((await req.formData()).get('foto'));
  if (!foto) return ruim('Falta a foto.');
  return gravar(id, await enviarFoto(await paraWebp(foto), 'avatar'));
});
export const DELETE = (_: Request, { params }: C) => rota(async () => {
  const { id } = await params;
  await paginaMinha(id, 'pessoas');
  return gravar(id, { files: [] });
});
