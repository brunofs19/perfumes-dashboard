import { tomDe } from '@/lib/armario';

/** A cor de verdade, para ver ao lado do nome. */
export const Tom = ({ v }: { v: string }) => <i className="tom" style={{ background: tomDe(v) }} />;

/** Ordem dos retalhos em app/armario/estampas.webp, 5 por linha. O último vale para qualquer estampa sem retalho próprio. */
const RETALHOS = [
  'Sólido', 'Listrado', 'Risca De Giz', 'Xadrez', 'Príncipe De Gales', 'Pied De Poule', 'Espinha De Peixe', 'Pontos', 'Geométrico', 'Bloco De Cores',
  'Print', 'Abstrato', 'Floral', 'Animal', 'Camuflado', 'Paisley', 'Tie Dye', 'Degradê', 'Outros',
];
const qual = (v: string) => { const i = RETALHOS.indexOf(v); return i < 0 ? RETALHOS.length - 1 : i; };
export const porRetalho = (a: string, b: string) => qual(a) - qual(b);
/** Um retalho de tecido com a estampa. */
export const Pano = ({ v }: { v: string }) => <i className="pano" style={{ backgroundPosition: `${(qual(v) % 5) * 25}% ${Math.floor(qual(v) / 5) * 100 / 3}%` }} />;
