import sharp from 'sharp';

/** Onde a peça fica no armário. Cada lugar tem um quadro de tamanho fixo, para nada pular de lugar enquanto as fotos carregam. */
export const LUGARES = {
  cabide: { w: 528, h: 660, caixa: [24, 6, 480, 600] },
  apoio: { w: 528, h: 400, caixa: [24, 20, 480, 346] },
  nicho: { w: 400, h: 520, caixa: [42, 52, 316, 416] },
  'nicho-largo': { w: 600, h: 363, caixa: [40, 34, 520, 295] },
} as const;
export type Lugar = keyof typeof LUGARES;
type Crua = { px: Buffer; w: number; h: number };

/** Expande (v=1) ou encolhe (v=0) a máscara em r pixels, nos dois sentidos. */
function cresce(m: Uint8Array, w: number, h: number, r: number, v: 0 | 1): Uint8Array {
  let a = m;
  for (const [passo, n, salto, linhas] of [[1, w, w, h], [w, h, 1, w]] as const) {
    const b = new Uint8Array(a.length);
    for (let l = 0; l < linhas; l++) {
      const i0 = l * salto;
      let perto = -1e9;
      for (let k = 0; k < n; k++) { const i = i0 + k * passo; if (a[i] === v) perto = k; b[i] = k - perto <= r ? v : 1 - v; }
      perto = 1e9;
      for (let k = n - 1; k >= 0; k--) { const i = i0 + k * passo; if (a[i] === v) perto = k; if (perto - k <= r) b[i] = v; }
    }
    a = b;
  }
  return a;
}
/** Marca tudo o que se alcança a partir da borda andando só por onde `livre` é 1. */
function pelaBorda(livre: Uint8Array, w: number, h: number): Uint8Array {
  const r = new Uint8Array(w * h), fila = new Int32Array(w * h);
  let n = 0;
  const poe = (i: number) => { if (livre[i] && !r[i]) { r[i] = 1; fila[n++] = i; } };
  for (let x = 0; x < w; x++) { poe(x); poe((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { poe(y * w); poe(y * w + w - 1); }
  for (let k = 0; k < n; k++) {
    const i = fila[k], x = i % w;
    if (x) poe(i - 1);
    if (x < w - 1) poe(i + 1);
    if (i >= w) poe(i - w);
    if (i < w * (h - 1)) poe(i + w);
  }
  return r;
}

/**
 * Fundo que ficou preso dentro da peça: o miolo da pulseira, o espaço entre a manga e o corpo. É branco puro e chapado, e tecido branco não é.
 * Em peça branca não mexe: ali uma dobra estourada de luz pareceria um furo.
 */
function abrirVaos(px: Buffer, peca: Uint8Array, w: number, h: number) {
  const n = w * h, puro = new Uint8Array(n);
  let claros = 0, total = 0;
  for (let i = 0; i < n; i++) {
    if (!peca[i]) continue;
    const v = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    if (v >= 254) puro[i] = 1;
    else { total++; if (v > 222) claros++; }
  }
  if (claros > total * 0.4) return;
  const nucleo = cresce(puro, w, h, 1, 0), visto = new Uint8Array(n), fila = new Int32Array(n), vaos = new Uint8Array(n);
  for (let s = 0; s < n; s++) {
    if (!nucleo[s] || visto[s]) continue;
    let a = 0, b = 0;
    fila[b++] = s; visto[s] = 1;
    while (a < b) {
      const i = fila[a++], x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && nucleo[j] && !visto[j]) { visto[j] = 1; fila[b++] = j; }
    }
    if (b > n * 0.0003) for (let k = 0; k < b; k++) vaos[fila[k]] = 1;
  }
  const largo = cresce(vaos, w, h, 2, 1);
  for (let i = 0; i < n; i++) if (largo[i] && px[i * 4] >= 250 && px[i * 4 + 1] >= 250 && px[i * 4 + 2] >= 250) peca[i] = 0;
}

/**
 * O fundo que sobra onde o branco largo não entra: o fio claro nos cantos do contorno e a cunha entre a manga e o corpo, ou entre as pernas da calça.
 * É uma mancha clara encostada no fundo, com tecido mais escuro logo ao lado. Sola e camisa brancas não têm isso, e brilho de metal não é branco de papel: ficam.
 */
function limparContorno(px: Buffer, peca: Uint8Array, w: number, h: number) {
  const n = w * h, visto = new Uint8Array(n), fila = new Int32Array(n), escala = Math.max(w, h) / 1000, d = Math.max(2, Math.round(4 * escala));
  const v = (i: number) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  const volta = [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]];
  for (let s = 0; s < n; s++) {
    if (!peca[s] || visto[s] || v(s) < 215) continue;
    let a = 0, b = 0, encosta = false;
    fila[b++] = s; visto[s] = 1;
    while (a < b) {
      const i = fila[a++], x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= n) continue;
        if (!peca[j]) encosta = true;
        else if (!visto[j] && v(j) >= 215) { visto[j] = 1; fila[b++] = j; }
      }
    }
    if (!encosta) continue;
    let papel = 0, perto = 0, soma = 0, q = 0;
    for (let k = 0; k < b; k++) {
      const x = fila[k] % w, y = (fila[k] - x) / w;
      let tem = 0;
      if (v(fila[k]) >= 250) papel++;
      for (const [dx, dy] of volta) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && peca[j] && v(j) < 205) { soma += v(j); q++; tem = 1; }
      }
      perto += tem;
    }
    const vizinho = q ? soma / q : 255, fio = b <= 90 * escala * escala && vizinho < 130;
    const cunha = perto > b * 0.9 && papel > b * (vizinho < 120 ? 0.2 : 0.3) && vizinho < 160;
    if (fio || cunha) for (let k = 0; k < b; k++) peca[fila[k]] = 0;
  }
}

/**
 * Peça sem fundo, aparada rente. Aceita recorte pronto (fundo transparente) ou foto de catálogo (fundo branco).
 * Foto com ambiente ao fundo devolve null: não dá para recortar sem estragar.
 */
export async function semFundo(b: Buffer, aparar = true): Promise<Crua | null> {
  const { data: px, info: { width: w, height: h } } = await sharp(b).rotate().resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = w * h, borda: number[] = [];
  for (let x = 0; x < w; x++) borda.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) borda.push(y * w, y * w + w - 1);
  if (borda.filter((i) => px[i * 4 + 3] < 24).length < borda.length * 0.3) {
    const branco = (i: number, t: number) => px[i * 4] >= t && px[i * 4 + 1] >= t && px[i * 4 + 2] >= t;
    if (borda.filter((i) => branco(i, 244)).length < borda.length * 0.85) return null;
    const livre = new Uint8Array(n);
    for (let i = 0; i < n; i++) livre[i] = branco(i, 250) ? 1 : 0;
    // O branco do fundo só entra por vãos largos: numa camisa branca, as falhas finas do contorno não deixam vazar.
    const r = Math.max(2, Math.round(Math.max(w, h) / 400));
    const fundo = cresce(pelaBorda(cresce(livre, w, h, r, 0), w, h), w, h, r, 1);
    let peca = new Uint8Array(n);
    for (let i = 0; i < n; i++) peca[i] = fundo[i] && livre[i] ? 0 : 1;
    abrirVaos(px, peca, w, h);
    limparContorno(px, peca, w, h);
    peca = cresce(peca, w, h, 1, 0) as Uint8Array<ArrayBuffer>; // tira o fio branco do contorno
    const macia = await sharp(Buffer.from(peca.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();
    for (let i = 0; i < n; i++) px[i * 4 + 3] = macia[i];
  }
  if (!aparar) return { px, w, h };
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 8 || y1 - y0 < 8) return null;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  return { px: await sharp(px, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: y0, width: cw, height: ch }).raw().toBuffer(), w: cw, h: ch };
}

/** A peça sem fundo, com a moldura da foto preservada: nos looks salvos, a posição vale para a foto inteira. */
export async function recorte(b: Buffer, lado = 480): Promise<Buffer> {
  const r = await semFundo(b, false);
  return (r ? sharp(r.px, { raw: { width: r.w, height: r.h, channels: 4 } }) : sharp(b).rotate())
    .resize(lado, lado, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 90, effort: 2 }).toBuffer();
}

const LUZ = { cabide: [1.03, 0.9], apoio: [1.02, 0.96], nicho: [1, 1], 'nicho-largo': [1, 1] } as const;

/** A peça pronta para o armário: recortada, no tamanho do lugar, com a luz que vem de cima e a sombra que ela faz atrás ou embaixo. */
export async function noArmario(b: Buffer, lugar: Lugar): Promise<Buffer> {
  const { w, h, caixa: [cx, cy, cw, ch] } = LUGARES[lugar];
  const r = await semFundo(b);
  const peca = r ? sharp(r.px, { raw: { width: r.w, height: r.h, channels: 4 } }) : sharp(b).rotate().ensureAlpha();
  // Foto com ambiente ao fundo entra inteira, como foto revelada.
  const { data, info } = await peca.resize(cw, ch, { fit: 'inside' }).sharpen().raw().toBuffer({ resolveWithObject: true });
  const x0 = cx + ((cw - info.width) >> 1), y0 = lugar === 'cabide' ? cy : lugar === 'apoio' ? cy + ch - info.height : cy + ((ch - info.height) >> 1);
  const cor = Buffer.alloc(w * h * 4), alfa = Buffer.alloc(w * h), chao = Buffer.alloc(w * h), [claro, escuro] = LUZ[lugar];
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4, p = (y + y0) * w + x + x0, k = claro + (escuro - claro) * (y / info.height);
    for (let c = 0; c < 3; c++) cor[p * 4 + c] = Math.min(255, data[i + c] * k);
    alfa[p] = cor[p * 4 + 3] = data[i + 3];
    if (lugar === 'apoio') { // sombra de contato: a base da peça achatada no chão
      const q = Math.round(y0 + info.height - 6 - (info.height - y) * 0.16);
      if (y > info.height * 0.5) chao[q * w + x + x0] = Math.max(chao[q * w + x + x0], data[i + 3]);
    }
  }
  const borrar = async (m: Buffer, s: number) => sharp(m, { raw: { width: w, height: h, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer();
  const camadas: [Buffer, number, number, number][] = lugar === 'cabide'
    ? [[await borrar(alfa, 3), 2, 4, 0.34], [await borrar(alfa, 17), 0, 20, 0.42]]
    : lugar === 'apoio' ? [[await borrar(chao, 4), 0, 3, 0.62], [await borrar(chao, 15), 0, 8, 0.5]]
    : [[await borrar(alfa, 2.5), 3, 4, 0.42], [await borrar(alfa, 11), 9, 12, 0.34]];
  const sombra = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let luz = 1;
    for (const [m, dx, dy, f] of camadas) { const u = x - dx, v = y - dy; if (u >= 0 && v >= 0 && u < w && v < h) luz *= 1 - (m[v * w + u] / 255) * f; }
    const p = (y * w + x) * 4;
    sombra[p] = 24; sombra[p + 1] = 15; sombra[p + 2] = 10; sombra[p + 3] = Math.round(255 * (1 - luz));
  }
  const raw = { width: w, height: h, channels: 4 as const };
  return sharp(sombra, { raw }).composite([{ input: cor, raw }]).webp({ quality: 84, alphaQuality: 90, effort: 2 }).toBuffer();
}
