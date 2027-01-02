import type { Ficha } from './claude';
import { paraWebp } from './imagem';

/** O Google só gera imagens: refotografa a peça e veste o avatar. Ler, conferir e sugerir é com o Claude (claude.ts). */
const BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';
// Se um modelo não aceitar o pedido, for aposentado, demorar ou estiver fora do ar, o app passa para o seguinte.
const MODELOS = [...new Set([process.env.GEMINI_MODELO_IMAGEM || 'gemini-nano-banana-3', 'gemini-nano-banana-3', 'gemini-nano-banana-2.1', 'gemini-3.1-flash-image'])];

/** Diz o que fazer quando o Google recusa. O código fica na frase para um print já mostrar a causa. */
function recusa(status: number, corpo: string): string {
  const cod = `(código ${status})`;
  if (status === 402 || /prepay/i.test(corpo)) return `Faltam créditos no Google. Abra aistudio.google.com/apikey, entre em Billing e compre créditos ${cod}.`;
  if (/spend(ing)? cap/i.test(corpo)) return `O limite mensal de gasto definido no Google foi atingido. Aumente no AI Studio, na página Spend ${cod}.`;
  if (/free_tier|FAILED_PRECONDITION/.test(corpo) || (status === 403 && /billing/i.test(corpo))) return `O plano gratuito do Google não cobre este pedido. Ative o pagamento em aistudio.google.com/apikey, em Set up billing ${cod}.`;
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key (not valid|expired)/i.test(corpo)) return `O Google não aceitou a chave do app. Crie outra em aistudio.google.com/apikey e troque a GEMINI_API_KEY no Vercel ${cod}.`;
  if (status === 429) return `Muitos pedidos ao Google em pouco tempo. Espere um minuto e tente de novo ${cod}.`;
  if (status === 404) return `O Google não liberou os modelos de IA para esta conta ${cod}.`;
  if (status >= 500) return `A IA do Google está fora do ar agora. Tente de novo em alguns minutos ${cod}.`;
  return `O Google recusou este pedido. Tente com outra foto ${cod}.`;
}

type Ajustes = { tamanho?: '1K' | '2K'; pensar?: boolean; prazo?: number; sinal?: AbortSignal };
const imagem = (b: Buffer) => ({ inlineData: { mimeType: 'image/jpeg', data: b.toString('base64') } });

async function gerarImagem(parts: unknown[], aspectRatio: string, { tamanho = '2K', pensar = false, prazo = 110_000, sinal }: Ajustes = {}): Promise<Buffer> {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) throw new Error('Falta configurar a chave GEMINI_API_KEY.');
  const fim = Date.now() + prazo;
  let erro = '';
  for (let i = 0; i < MODELOS.length && (!i || fim - Date.now() > 15_000);) {
    const modelo = MODELOS[i];
    let status = 0, corpo = '';
    try {
      const limite = AbortSignal.timeout(Math.min(90_000, fim - Date.now()));
      const r = await fetch(`${BASE}/v1beta/models/${modelo}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': chave }, signal: sinal ? AbortSignal.any([limite, sinal]) : limite,
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio, imageSize: tamanho }, ...(pensar && { thinkingConfig: { thinkingLevel: 'HIGH' } }) },
        }),
      });
      status = r.status;
      if (r.ok) {
        const j = await r.json();
        // Partes marcadas como "thought" são rascunhos do modelo, não o resultado.
        const d = j.candidates?.[0]?.content?.parts?.filter((p: any) => p.inlineData?.data && !p.thought).pop();
        if (d) return Buffer.from(d.inlineData.data, 'base64');
        console.error('gemini', modelo, 'sem imagem', j.candidates?.[0]?.finishReason ?? j.promptFeedback?.blockReason);
        erro ||= 'A IA não devolveu uma imagem para esta foto. Tente de novo ou use outra foto.';
        i++; continue;
      }
      corpo = await r.text();
    } catch (e) {
      if (sinal?.aborted) throw e;
      console.error('gemini', modelo, e);
      erro ||= 'A IA do Google demorou demais ou não respondeu. Tente de novo.';
      i++; continue;
    }
    console.error('gemini', modelo, status, corpo.slice(0, 500));
    if (status === 400 && pensar && /thinking/i.test(corpo)) { pensar = false; continue; } // este modelo não tem esse ajuste: repete sem ele
    if (!erro || status !== 404) erro = recusa(status, corpo); // 404 de um reserva não esconde a causa
    if ([401, 402, 403, 429].includes(status) || /API_KEY|API key|FAILED_PRECONDITION/.test(corpo)) break; // é a conta ou a chave: outro modelo não resolve
    i++;
  }
  throw new Error(erro);
}

const APRESENTACAO: Record<Ficha['apresentacao'], string> = {
  corpo: 'Clothing for the torso or legs: invisible mannequin (ghost mannequin) shot. The piece is filled by an invisible body that fits it well, camera straight on, level and symmetrical, showing the same side as in IMAGE 1. It has real volume: rounded chest, shoulders and back, sleeves hanging naturally close to the body with open, rounded cuffs, hem curving around the body. A collar or neckline stands around an invisible neck, so the inside of the back and the neck label can be seen. Trousers, shorts and skirts have an open, rounded waistband and legs hanging straight. Only a few soft natural drapes. No person, skin, mannequin, hanger, stand or pins.',
  calcado: 'Footwear: every shoe in the wardrobe is photographed in the same position, whatever the angle of IMAGE 1. The pair stands on a white surface, side by side and slightly overlapping, in three-quarter view from slightly above, heels to the left and toes pointing to the RIGHT of the frame. The nearer shoe shows its side facing the camera. If IMAGE 1 shows a single shoe, show only that one. Get there by turning the shoes, never by mirroring the photo: logos and lettering must read the right way round. No person, foot, hand, box or stand.',
  bone: 'Caps, hats and beanies: every one in the wardrobe is photographed in the same position, whatever the angle of IMAGE 1. It rests on a white surface facing the camera straight on, level and symmetrical, brim toward the viewer, crown rounded as if worn. Turn the item, never mirror the photo. What IMAGE 1 does not show stays plain: do not invent a logo or lettering on the front, and a logo on the side stays on that side, seen only as far as it would be from the front. No person, head, hand, box or stand.',
  apoiado: 'Bags, glasses, watches and jewelry: the item rests naturally on a white surface, seen from nearly the same angle as in IMAGE 1 so that no hidden side has to be invented, with its true three-dimensional shape, clean and well kept. If IMAGE 1 shows a pair, keep the pair. No person, hand, box or stand.',
  plano: 'Ties, belts, scarves, socks, underwear and swimwear: neat flat lay seen from directly above, aligned, with the real thickness and relief of the material. No person, body shape, mannequin or hanger.',
};
/** Close de um detalhe da peça real: grande para o Google copiar, pequeno para o Claude comparar. */
export type Close = { nome: string; descricao: string; texto: string; foto: Buffer; mini: Buffer };
const escrito = (t: string) => `The lettering reads exactly "${t}" (${[...t].join('-')}).`;

/** Foto de estúdio da mesma peça. Os closes mostram o que se perderia na foto inteira: etiqueta, logo, botões. */
export const fotografar = (peca: Buffer, ficha: Ficha | null, closes: Close[], ajuste: string, op: Ajustes) =>
  gerarImagem([
    { text: 'IMAGE 1, the item (phone snapshot, may be creased, tilted or badly lit):' }, imagem(peca),
    ...closes.flatMap((c, i) => [{ text: `IMAGE ${i + 2}, close-up of the same item (phone snapshot):` }, imagem(c.foto)]),
    {
      text: `Photograph the item in IMAGE 1 again in a professional studio, for the online catalog of a luxury fashion house. It must be recognized as this very same piece, not a similar one.
${ficha ? `\nITEM: ${ficha.peca}. ${ficha.descricao}\n` : ''}
PRESENTATION
${ficha ? APRESENTACAO[ficha.apresentacao] : Object.values(APRESENTACAO).join('\n')}

KEEP IDENTICAL
${closes.map((c, i) => `- IMAGE ${i + 2} shows: ${c.descricao}${c.texto ? ` ${escrito(c.texto)}` : ''}\n`).join('')}- Same color and shade, fabric and weave, cut, length and proportions; same number, size, color and position of buttons, lines, pockets, seams and logos.
- Never add, remove, simplify or restyle a detail. If lettering cannot be read, leave it unreadable: never write another word or brand.
- If a part is folded or hidden, complete it in the plainest way that matches what is visible.

PHOTOGRAPHY
Real photograph: medium-format camera, 100 mm lens, f/11, everything sharp. Large softbox from the upper left and weaker fill from the right, so that soft highlights and shading reveal the volume, with the fabric texture visible even in dark colors. Freshly steamed: no creases, fold marks, lint, hair or dust. Pure white background (#FFFFFF) up to the edges, with only a soft light-gray shadow close to the item. The item is complete, centered and level, and fills about 88% of the frame. No text or watermark outside the item.
Avoid: flat cut-out look, 3D-render or plastic sheen, drawn edges, over-smoothed fabric, HDR.${ajuste ? `\n\nA PREVIOUS ATTEMPT WAS WRONG. This time: ${ajuste}` : ''}`,
    },
  ], '4:5', { pensar: true, ...op });

/** Refaz ampliado um ponto da foto pronta, copiando da peça real. */
export const consertar = (ponto: Buffer, reais: Buffer[], pedido: string, textos: string[], op: Ajustes) =>
  gerarImagem([
    { text: 'IMAGE 1, part of a finished catalog photo:' }, imagem(ponto),
    ...reais.flatMap((b, i) => [{ text: `IMAGE ${i + 2}, the real item at that spot (phone snapshot, may be tilted, creased or blurred):` }, imagem(b)]),
    {
      text: `Edit IMAGE 1. Change only this: ${pedido}
${textos.map((t) => `${escrito(t)} Same typeface, weight, color, spacing and relative size as on the real item.\n`).join('')}Take shape, lettering, colors and proportions from the real item. Take perspective, light and sharpness from IMAGE 1. The result must look like the real woven, printed, sewn or metal detail photographed in a studio, never drawn or pasted on.
Keep everything else in IMAGE 1 exactly as it is: framing, scale, position, fabric, seams, shadows and background. Do not crop, zoom, rotate or recompose.`,
    },
  ], '1:1', { tamanho: '1K', pensar: true, ...op });

export const vestirAvatar = async (avatar: Buffer, pecas: { foto: Buffer; nome: string }[]) =>
  paraWebp(await gerarImagem([
    { text: 'PERSON (adult, the app user):' }, imagem(avatar),
    ...pecas.flatMap((p, i) => [{ text: `ITEM ${i + 1}: ${p.nome}` }, imagem(p.foto)]),
    {
      text: `Virtual try-on. Create one full-body photo of the PERSON wearing ALL the ITEMS together, head to shoes.
- Keep the person's face, hair, skin tone, age, body shape and proportions exactly as in the photo. Do not slim, enhance or beautify.
- Reproduce each item faithfully: color, fabric, print, logos, details. Natural fit and layering. Each item where it is normally worn.
- If the items do not cover the whole body, keep what the person already wears there, or use plain neutral basics. The person is always fully and modestly dressed.
- Natural standing pose facing the camera, plain light studio background, soft light, sharp, no text.`,
    },
  ], '3:4'), 2048, 90);
