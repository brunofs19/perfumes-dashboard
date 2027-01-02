import sharp from 'sharp';

const LIMITE = 12 * 1024 * 1024;

export async function lerImagem(f: FormDataEntryValue | null): Promise<Buffer | null> {
  if (!(f instanceof File) || !f.size) return null;
  if (f.size > LIMITE) throw new Error('Foto grande demais.');
  return Buffer.from(await f.arrayBuffer());
}
/** Gira conforme a câmera, limita o tamanho e remove metadados (inclusive localização). */
export const paraWebp = (b: Buffer, lado = 2048, quality = 88) =>
  sharp(b).rotate().resize(lado, lado, { fit: 'inside', withoutEnlargement: true }).webp({ quality }).toBuffer();
export const paraIA = (b: Buffer, lado = 1600) =>
  sharp(b).rotate().resize(lado, lado, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality: 90 }).toBuffer();
/** A original fica maior que a tratada: é dela que a IA copia etiqueta e logo quando a foto é tratada de novo. */
export const paraGuardar = (b: Buffer) => paraWebp(b, 3072, 86);

/** Retângulo em pixels: canto de cima à esquerda e canto de baixo à direita. */
export type Caixa = { x0: number; y0: number; x1: number; y1: number };
export const ladoMaior = (c: Caixa) => Math.max(c.x1 - c.x0, c.y1 - c.y0);
export const medidas = async (b: Buffer) => { const { width, height } = await sharp(b).metadata(); return { width, height }; };

/** Foto no maior tamanho que o Claude enxerga sem encolher. Assim as posições que ele devolve valem nos pixels dela. */
export type Vista = { foto: Buffer; width: number; height: number; escala: number };
export async function paraClaude(b: Buffer): Promise<Vista> {
  const m = await medidas(b);
  const cabe = (k: number) => {
    const x = Math.ceil((m.width * k) / 28), y = Math.ceil((m.height * k) / 28);
    return Math.max(x, y) * 28 <= 2576 && x * y <= 4784;
  };
  let escala = 1;
  while (!cabe(escala)) escala -= 0.005;
  const width = Math.floor(m.width * escala), height = Math.floor(m.height * escala);
  return { foto: await sharp(b).resize(width, height, { fit: 'fill' }).jpeg({ quality: 92 }).toBuffer(), width, height, escala };
}
/** Leva a caixa apontada pela IA para os pixels da foto inteira. Caixa sem área não vale. */
export function naFoto(c: Caixa, v: Vista): Caixa | null {
  const x = (n: number) => Math.min(v.width, Math.max(0, n)) / v.escala, y = (n: number) => Math.min(v.height, Math.max(0, n)) / v.escala;
  const r = { x0: x(c.x0), y0: y(c.y0), x1: x(c.x1), y1: y(c.y1) };
  return r.x1 - r.x0 >= 6 && r.y1 - r.y0 >= 6 ? r : null;
}

/** Recorta a caixa com folga em volta (fração do lado maior). O close pequeno é ampliado para a IA ver os detalhes. */
export async function recortar(b: Buffer, c: Caixa, folga: number, lado: number, ampliar = true): Promise<Buffer> {
  const m = await medidas(b), f = folga * ladoMaior(c);
  const left = Math.max(0, Math.floor(c.x0 - f)), top = Math.max(0, Math.floor(c.y0 - f));
  const width = Math.min(m.width, Math.ceil(c.x1 + f)) - left, height = Math.min(m.height, Math.ceil(c.y1 + f)) - top;
  return sharp(b).extract({ left, top, width, height }).resize(lado, lado, { fit: 'inside', withoutEnlargement: !ampliar }).jpeg({ quality: 93 }).toBuffer();
}

/** A IA às vezes devolve um branco levemente cinza, que vira uma moldura nos looks. Clareia até o fundo ser branco de verdade. */
export async function fundoBranco(b: Buffer): Promise<Buffer> {
  const N = 64, p = await sharp(b).flatten({ background: '#fff' }).toColourspace('srgb').resize(N, N, { fit: 'fill' }).raw().toBuffer();
  const meio = [0, 1, 2].map((k) => {
    const v: number[] = [];
    for (let i = 0; i < N; i++) for (const q of [i, (N - 1) * N + i, i * N, i * N + N - 1]) v.push(p[q * 3 + k]);
    return v.sort((x, y) => x - y)[v.length >> 1];
  });
  const s = sharp(b).flatten({ background: '#fff' });
  // Abaixo disso o fundo não é branco, e clarear mudaria a cor da peça.
  return (Math.min(...meio) < 236 ? s : s.linear(meio.map((v) => 255 / v), [0, 0, 0])).png({ compressionLevel: 3 }).toBuffer();
}

/** Quadrado em volta do ponto a corrigir, com espaço para a IA entender onde ele fica. */
function quadro(c: Caixa, m: { width: number; height: number }) {
  const lado = Math.round(Math.min(m.width, m.height, Math.max(256, 2.4 * ladoMaior(c))));
  const inicio = (a: number, b: number, max: number) => Math.round(Math.min(max - lado, Math.max(0, (a + b - lado) / 2)));
  return { left: inicio(c.x0, c.x1, m.width), top: inicio(c.y0, c.y1, m.height), width: lado, height: lado };
}
export const ampliarPonto = async (img: Buffer, c: Caixa) =>
  sharp(img).extract(quadro(c, await medidas(img))).resize(1024, 1024, { kernel: 'lanczos3' }).jpeg({ quality: 95 }).toBuffer();

export type Remendo = { input: Buffer; raw: { width: number; height: number; channels: 4 }; left: number; top: number };
/**
 * Aproveita do quadro refeito pela IA só o ponto corrigido. Ela costuma deslocar ou mudar um pouco o resto, então:
 * alinha pelo que não devia mudar, iguala a cor e deixa a borda esfumada. Se o quadro voltou diferente demais, não serve (null).
 */
export async function remendar(img: Buffer, novo: Buffer, c: Caixa): Promise<Remendo | null> {
  const q = quadro(c, await medidas(img)), L = q.width;
  const [a, b] = await Promise.all([
    sharp(img).extract(q).flatten({ background: '#fff' }).raw().toBuffer(),
    sharp(novo).flatten({ background: '#fff' }).toColourspace('srgb').resize(L, L, { fit: 'fill' }).raw().toBuffer(),
  ]);
  const folga = 4 + 0.12 * ladoMaior(c), esfuma = 0.08 * L;
  const fora = (x: number, y: number) => Math.min(1, Math.hypot(
    Math.max(c.x0 - q.left - folga - x, x - (c.x1 - q.left + folga), 0),
    Math.max(c.y0 - q.top - folga - y, y - (c.y1 - q.top + folga), 0)) / esfuma);

  const alcance = Math.ceil(0.03 * L), passo = Math.max(1, Math.round(alcance / 8)), malha = Math.max(1, Math.round(L / 128));
  const pontos: number[] = [];
  for (let y = alcance; y < L - alcance; y += malha) for (let x = alcance; x < L - alcance; x += malha) if (fora(x, y) === 1) pontos.push((y * L + x) * 3);
  let dx = 0, dy = 0, cor = [0, 0, 0];
  if (pontos.length > 200) {
    const erro = (d: number, t: number[]) => {
      let s = 0;
      for (const i of pontos) for (let k = 0; k < 3; k++) s += Math.abs(a[i + k] - b[i + d * 3 + k] - t[k]);
      return s / pontos.length / 3;
    };
    let menor = Infinity;
    for (let y = -alcance; y <= alcance; y += passo) for (let x = -alcance; x <= alcance; x += passo) {
      const e = erro(y * L + x, cor) + 0.002 * Math.hypot(x, y); // no empate, fica o mais perto
      if (e < menor) [menor, dx, dy] = [e, x, y];
    }
    const d = (dy * L + dx) * 3;
    cor = [0, 1, 2].map((k) => pontos.reduce((s, i) => s + a[i + k] - b[i + d + k], 0) / pontos.length);
    if (erro(dy * L + dx, cor) > 14) return null;
  }
  const input = Buffer.alloc(L * L * 4), dentro = (n: number) => Math.min(L - 1, Math.max(0, n));
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const f = fora(x, y);
    if (f === 1) continue;
    const i = (y * L + x) * 4, j = (dentro(y + dy) * L + dentro(x + dx)) * 3;
    for (let k = 0; k < 3; k++) input[i + k] = Math.min(255, Math.max(0, Math.round(b[j + k] + cor[k])));
    input[i + 3] = Math.round(255 * (1 - f * f * (3 - 2 * f)));
  }
  return { input, raw: { width: L, height: L, channels: 4 }, left: q.left, top: q.top };
}
export const montar = (img: Buffer, r: Remendo[]) => (r.length ? sharp(img).composite(r).png({ compressionLevel: 3 }).toBuffer() : Promise.resolve(img));
