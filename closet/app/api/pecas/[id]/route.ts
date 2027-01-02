import { NextResponse } from 'next/server';
import { acesso, paginaMinha } from '@/lib/acesso';
import { limparCampos, paraNotion } from '@/lib/campos';
import { lerImagem, paraGuardar, paraWebp } from '@/lib/imagem';
import { baixarFoto, custoPorUso, enviarFoto, lerPeca, notion } from '@/lib/notion';
import { rota } from '@/lib/rota';

export const maxDuration = 60;
type C = { params: Promise<{ id: string }> };

/** Grava só os campos enviados, para não desfazer edições feitas direto no Notion. */
export const PATCH = (req: Request, { params }: C) => rota(async () => {
  const { id } = await params;
  const atual = lerPeca(await paginaMinha(id, 'pecas'));
  const fd = await req.formData();
  const campos = limparCampos(JSON.parse(String(fd.get('campos') ?? '{}')));
  if ((await acesso()).eu) delete campos.dono; // com acesso separado, a peça não muda de armário
  const props = paraNotion(campos);
  if ('usos' in campos || 'preco' in campos) {
    const { preco, usos } = { ...atual, ...campos };
    props['Custo por uso'] = custoPorUso(preco, usos);
  }
  const original = await lerImagem(fd.get('original'));
  const tratada = await lerImagem(fd.get('tratada'));
  if (original) props['Foto original'] = await enviarFoto(await paraGuardar(original), 'original');
  else if (tratada && !atual.original && atual.foto) {
    // Primeira vez que a foto é tratada: guarda a que existia antes de trocar.
    const antes = await baixarFoto(id);
    if (antes) props['Foto original'] = await enviarFoto(await paraGuardar(antes), 'original');
  }
  if (tratada || original) props['Foto'] = await enviarFoto(await paraWebp((tratada ?? original)!, 2048, 90), 'foto');
  const pg = await notion.pages.update({ page_id: id, properties: props as any });
  return NextResponse.json(lerPeca(pg));
});

/** Vai para a lixeira do Notion, de onde dá para recuperar. */
export const DELETE = (_: Request, { params }: C) => rota(async () => {
  const { id } = await params;
  await paginaMinha(id, 'pecas');
  await notion.pages.update({ page_id: id, in_trash: true });
  return NextResponse.json({ ok: true });
});
