import { baixarFoto } from '@/lib/notion';
import { paraWebp } from '@/lib/imagem';
import { LUGARES, noArmario, recorte, type Lugar } from '@/lib/recorte';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 30;
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) => rota(async () => {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const foto = await baixarFoto(id, q.get('q') === 'original' ? 'original' : 'foto', q.get('u'));
  if (!foto) return ruim('Sem foto.', 404);
  const t = q.get('t') ?? ''; // sem nada, a foto grande; cheia quando ela vai para a IA; os outros, para caber na tela
  const img = t in LUGARES ? await noArmario(foto, t as Lugar) : t === 'recorte' ? await recorte(foto)
    : await paraWebp(foto, t === 'mini' ? 480 : t === 'cheia' ? 3072 : 2048, t === 'mini' ? 80 : 90);
  // O endereço leva a versão da foto, então pode ficar guardado no aparelho.
  return new Response(new Uint8Array(img), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=31536000, immutable' } });
});
