import type { Dados, Peca, Perfume, Relogio } from './tipos';

/**
 * De quem é cada coisa e o que a outra pessoa pode ver. Cada um tem a própria coleção: vale a coluna Dono da tabela e,
 * sem ela, a coleção é da primeira pessoa cadastrada. Quem não é dono só encontra pela busca, sem valores, compra, papéis nem observações.
 */
export function colecoesDe(c: Pick<Dados, 'relogios' | 'perfumes' | 'semAcesso'>, [primeira = '']: string[], eu: string): Pick<Dados, 'relogios' | 'perfumes' | 'semAcesso'> {
  const minha = (x: { dono: string }) => !eu || x.dono === eu;
  return {
    semAcesso: !eu || eu === primeira ? c.semAcesso : [],
    relogios: c.relogios.map((r) => ({ ...r, dono: r.dono || primeira })).map((r) => (minha(r) ? r : {
      ...r, compra: '', garantia: '', revisao: '', pago: null, pagoUSD: null, novo: null, novoUSD: null, usadoUSD: null, faixa: '', decisao: '', analise: '', nota: '', manual: '', documentos: '', observacoes: '', estado: '', notionUrl: '',
    })),
    perfumes: c.perfumes.map((p) => ({ ...p, dono: p.dono || primeira })).map((p) => (minha(p) ? p : {
      ...p, compra: '', pago: '', precoUSD: null, indicado: '', observacoes: '', status: '', prioridade: '', notionUrl: '',
    })),
  };
}

/* ---------- o relógio e as fotos dele no closet ---------- */
const so = (s: string) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
const marcaDe = (s: string) => so(s).replace(/v/g, 'u'); // BVLGARI e Bulgari
/**
 * De que relógio é esta peça: pela referência no código, no nome ou nas notas; se não houver, pelo nome do modelo; se não houver, pela marca.
 * Os dois últimos só valem quando um único relógio serve. Na dúvida, a peça fica solta na gaveta.
 */
function relogioDa(p: Peca, relogios: Relogio[]): Relogio | undefined {
  const m = marcaDe(p.marca);
  if (!m || !/rel[óo]gio/i.test(p.categoria)) return;
  const mesma = relogios.filter((r) => { const x = marcaDe(r.marca); return x && (m.startsWith(x) || x.startsWith(m)); });
  const texto = so(`${p.codigo} ${p.nome} ${p.notas}`), unico = (l: Relogio[]) => (l.length === 1 ? l[0] : undefined);
  return mesma.find((r) => so(r.referencia).length > 3 && texto.includes(so(r.referencia)))
    ?? unico(mesma.filter((r) => { const nome = so(r.modelo.split(' ')[0]); return nome.length > 4 && texto.includes(nome); })) ?? unico(mesma);
}
export function ligar(pecas: Peca[], relogios: Relogio[], donoDe: (p: Peca) => string) {
  const m = new Map<string, Peca[]>(), tem = new Set<string>();
  for (const p of pecas) {
    const r = relogioDa(p, relogios);
    if (!r || r.status === 'Vendido' || p.status.includes('Arquivado') || (r.dono && donoDe(p) !== r.dono)) continue;
    m.set(r.id, [...(m.get(r.id) ?? []), p]); tem.add(p.id);
  }
  return { de: (r: Relogio) => m.get(r.id) ?? [], tem: (p: Peca) => tem.has(p.id) };
}

/* ---------- busca e uso ---------- */
export const textoRelogio = (r: Relogio) => ['relógio', r.marca, r.modelo, r.referencia, r.estilo, r.mostrador, r.material, r.movimento, r.pulseiras, r.dono];
export const textoPerfume = (p: Perfume) => ['perfume', p.marca, p.nome, p.categoria, p.concentracao, p.estilo, p.periodo, p.notas, p.dono, ...p.familia, ...p.ocasiao];
const OCASIOES: Record<string, RegExp> = { Trabalho: /trabalho/i, Academia: /academia/i, Festa: /jantar|formal|evento/i, Casual: /casual/i };
/** Praia e Viagem não existem na tabela de perfumes: com esses usos, a gaveta não aparece. */
export const perfumeServe = (p: Perfume, uso: string) => !uso || p.ocasiao.some((o) => OCASIOES[uso]?.test(o));

/* ---------- valor e prazos ---------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** "$6,499 – $8,299 (mai/2026)" vira mínimo, máximo e "maio de 2026". */
export function faixaDe(t: string) {
  const v = [...t.matchAll(/\$\s?([\d.,]*\d)/g)].map((x) => Number(x[1].replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'))), q = t.match(/(\p{L}{3})\p{L}*\/(\d{4})/u);
  const mes = q && MESES.find((m) => m.startsWith(q[1].toLowerCase()));
  return { min: v[0] ?? null, max: v[1] ?? v[0] ?? null, quando: mes ? `${mes} de ${q![2]}` : '' };
}
export const mesDe = (d: string) => (d ? `${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}` : '');
const PERTO = 90; // dias
/** O que pede atenção: garantia que acaba em até 90 dias, revisão que chega em até 90 dias ou já passou. */
export function avisos(r: Relogio, hoje: string) {
  const faltam = (d: string) => (d ? Math.round((+new Date(`${d}T12:00`) - +new Date(`${hoje}T12:00`)) / 864e5) : Infinity);
  const g = faltam(r.garantia), v = faltam(r.revisao);
  return [...(g >= 0 && g <= PERTO ? ['Garantia acabando'] : []), ...(v <= PERTO ? [v < 0 ? 'Revisão atrasada' : 'Revisão chegando'] : [])];
}
