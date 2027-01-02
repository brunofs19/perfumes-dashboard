import { lerImagem } from '@/lib/imagem';
import { fraseDoErro, rota, ruim } from '@/lib/rota';
import { tratarPeca } from '@/lib/tratar';
import type { Passo } from '@/lib/tipos';

export const maxDuration = 300;
/** Responde aos poucos, uma linha de JSON por passo, para a tela mostrar o andamento. */
export const POST = (req: Request) => rota(async () => {
  const fd = await req.formData();
  const foto = await lerImagem(fd.get('foto'));
  if (!foto) return ruim('Falta a foto da peça.');
  const marca = String(fd.get('marca') ?? '').trim().slice(0, 80);
  const parar = new AbortController(), cod = new TextEncoder();
  return new Response(new ReadableStream<Uint8Array>({
    async start(c) {
      const passo = (p: Passo) => { if (!parar.signal.aborted) c.enqueue(cod.encode(`${JSON.stringify(p)}\n`)); };
      const vivo = setInterval(() => passo({}), 8000); // a conexão não fica parada enquanto as IAs trabalham
      try { await tratarPeca(foto, marca, passo, parar.signal); } catch (e) { if (!parar.signal.aborted) passo({ erro: fraseDoErro(e) }); }
      clearInterval(vivo);
      passo({ fim: true });
      if (!parar.signal.aborted) c.close();
    },
    cancel() { parar.abort(); }, // a pessoa fechou a ficha ou trocou a foto
  }), { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform' } });
});
