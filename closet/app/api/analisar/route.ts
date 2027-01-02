import { NextResponse } from 'next/server';
import { lerPecaNasFotos } from '@/lib/claude';
import { lerImagem, paraClaude, paraIA } from '@/lib/imagem';
import { lerOpcoes } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const fd = await req.formData();
  const peca = await lerImagem(fd.get('foto'));
  if (!peca) return ruim('Falta a foto da peça.');
  const outras = (await Promise.all(fd.getAll('extra').slice(0, 4).map(lerImagem))).filter((b): b is Buffer => !!b);
  const [p, os, op] = await Promise.all([paraIA(peca, 2576).then(paraClaude), Promise.all(outras.map((b) => paraIA(b, 2000))), lerOpcoes()]);
  return NextResponse.json(await lerPecaNasFotos(p.foto, os, op));
});
