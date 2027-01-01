import { tratarFoto } from '@/lib/gemini';
import { lerImagem, paraIA } from '@/lib/imagem';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const foto = await lerImagem((await req.formData()).get('foto'));
  if (!foto) return ruim('Falta a foto da peça.');
  const img = await tratarFoto(await paraIA(foto, 2048));
  return new Response(new Uint8Array(img), { headers: { 'content-type': 'image/webp', 'cache-control': 'no-store' } });
});
