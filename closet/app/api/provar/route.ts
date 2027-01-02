import { paginaMinha } from '@/lib/acesso';
import { vestirAvatar } from '@/lib/gemini';
import { paraIA } from '@/lib/imagem';
import { baixarFoto, lerPeca } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';
import { SEM_PROVADOR } from '@/lib/tipos';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const { pessoa, pecas } = await req.json();
  if (typeof pessoa !== 'string' || !Array.isArray(pecas) || !pecas.length) return ruim('Escolha a pessoa e as peças.');
  if (pecas.length > 8) return ruim('Use no máximo 8 peças por look.');
  await paginaMinha(pessoa, 'pessoas');
  const avatar = await baixarFoto(pessoa);
  if (!avatar) return ruim('Envie primeiro a foto do avatar.');
  const itens = await Promise.all(pecas.map(async (id: string) => {
    const p = lerPeca(await paginaMinha(id, 'pecas'));
    if (SEM_PROVADOR.test(`${p.categoria} ${p.nome}`)) throw new Error('Roupas de praia e íntimas ficam fora do avatar. Tire essa peça para provar o look.');
    const foto = (await baixarFoto(id)) ?? (await baixarFoto(id, 'original'));
    if (!foto) throw new Error(`A peça "${p.nome}" está sem foto.`);
    return { nome: [p.categoria, p.marca, ...p.cores].filter(Boolean).join(', '), foto: await paraIA(foto, 1024) };
  }));
  const img = await vestirAvatar(await paraIA(avatar), itens);
  return new Response(new Uint8Array(img), { headers: { 'content-type': 'image/webp', 'cache-control': 'no-store' } });
});
