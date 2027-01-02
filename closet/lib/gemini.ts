import { paraWebp } from './imagem';

/** O Google só gera imagens: trata a foto da peça e veste o avatar. Ler e sugerir é com o Claude (claude.ts). */
const BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';
// Se um modelo não aceitar o pedido, for aposentado ou estiver fora do ar, o app passa para o seguinte.
const MODELOS = [...new Set([process.env.GEMINI_MODELO_IMAGEM || 'gemini-nano-banana-2.1', 'gemini-nano-banana-2.1', 'gemini-nano-banana-3', 'gemini-3.1-flash-image'])];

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

async function pedir(parts: unknown[], generationConfig: unknown): Promise<any[]> {
  if (!process.env.GEMINI_API_KEY) throw new Error('Falta configurar a chave GEMINI_API_KEY.');
  const body = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig });
  const signal = AbortSignal.timeout(110_000);
  let erro = '';
  for (const modelo of MODELOS) {
    const r = await fetch(`${BASE}/v1beta/models/${modelo}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body, signal,
    });
    if (r.ok) return (await r.json()).candidates?.[0]?.content?.parts ?? [];
    const corpo = await r.text();
    console.error('gemini', modelo, r.status, corpo.slice(0, 500));
    if (!erro || r.status !== 404) erro = recusa(r.status, corpo); // 404 de um reserva não esconde a causa
    if ([401, 402, 403, 429].includes(r.status) || /API_KEY|API key|FAILED_PRECONDITION/.test(corpo)) break; // é a conta ou a chave: outro modelo não resolve
  }
  throw new Error(erro);
}

const imagem = (b: Buffer) => ({ inlineData: { mimeType: 'image/jpeg', data: b.toString('base64') } });

async function gerarImagem(parts: unknown[], aspectRatio: string): Promise<Buffer> {
  const resp = await pedir(parts, {
    responseModalities: ['IMAGE'], imageConfig: { aspectRatio, imageSize: '2K' },
  });
  // Partes marcadas como "thought" são rascunhos do modelo, não o resultado.
  const d = resp.filter((p) => p.inlineData?.data && !p.thought).pop();
  if (!d) throw new Error('A IA não devolveu uma imagem para esta foto. Tente outra foto.');
  return paraWebp(Buffer.from(d.inlineData.data, 'base64'), 2048, 90);
}

export const tratarFoto = (foto: Buffer) =>
  gerarImagem([
    imagem(foto),
    {
      text: `Edit this photo into a professional e-commerce catalog photo of the SAME item.
- Keep only the main clothing item or accessory. Remove background, hanger, hands, people, mannequins and other objects.
- If it is a garment: remove every wrinkle, crease and fold mark as if freshly steamed, straighten it and show it laid out symmetrically, front view, fully visible.
- If it is a watch, jewelry, glasses, cap, bag or shoes: clean dust, smudges and glare and keep its real shape.
- Be strictly faithful: same color and shade, fabric texture, print, pattern scale, stitching, buttons, pockets, collar, proportions, logos and lettering, watch dial and hands. Never add, remove or redesign a detail. Do not fix or invent text that is unreadable.
- Sharp focus, high detail, soft even studio light, neutral white balance, pure white background (#FFFFFF), item centered with a small margin, no text, no watermark.`,
    },
  ], '1:1');

export const vestirAvatar = (avatar: Buffer, pecas: { foto: Buffer; nome: string }[]) =>
  gerarImagem([
    { text: 'PERSON (adult, the app user):' }, imagem(avatar),
    ...pecas.flatMap((p, i) => [{ text: `ITEM ${i + 1}: ${p.nome}` }, imagem(p.foto)]),
    {
      text: `Virtual try-on. Create one full-body photo of the PERSON wearing ALL the ITEMS together, head to shoes.
- Keep the person's face, hair, skin tone, age, body shape and proportions exactly as in the photo. Do not slim, enhance or beautify.
- Reproduce each item faithfully: color, fabric, print, logos, details. Natural fit and layering. Each item where it is normally worn.
- If the items do not cover the whole body, keep what the person already wears there, or use plain neutral basics. The person is always fully and modestly dressed.
- Natural standing pose facing the camera, plain light studio background, soft light, sharp, no text.`,
    },
  ], '3:4');
