import { NextResponse } from 'next/server';
import { identificarNaFoto } from '@/lib/claude';
import { lerImagem, paraIA } from '@/lib/imagem';
import { listarPecas } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const fotos = (await Promise.all((await req.formData()).getAll('foto').slice(0, 6).map(lerImagem))).filter((b): b is Buffer => !!b);
  if (!fotos.length) return ruim('Tire ao menos uma foto.');
  const [imgs, pecas] = await Promise.all([Promise.all(fotos.map((f) => paraIA(f, 2000))), listarPecas()]);
  const fora = pecas.filter((p) => !p.status.includes('Na lavanderia') && !p.status.includes('Arquivado'));
  return NextResponse.json({ itens: await identificarNaFoto(imgs, fora) });
});
