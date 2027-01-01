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
