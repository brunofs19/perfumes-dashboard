import { baixarFoto } from '@/lib/notion';
import { paraWebp } from '@/lib/imagem';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 30;
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) => rota(async () => {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const foto = await baixarFoto(id, q.get('q') === 'original' ? 'original' : 'foto', q.get('u'));
  if (!foto) return ruim('Sem foto.', 404);
  const t = q.get('t'); // mini nos cartões; cheia quando a foto vai para a IA
  const img = await paraWebp(foto, t === 'mini' ? 480 : t === 'cheia' ? 3072 : 2048, t === 'mini' ? 80 : 90);
  // O endereço leva a versão da foto, então pode ficar guardado no aparelho.
  return new Response(new Uint8Array(img), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=31536000, immutable' } });
});
