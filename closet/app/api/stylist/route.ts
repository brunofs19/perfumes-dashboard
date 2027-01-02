import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { dataValida, ids, texto } from '@/lib/campos';
import { conversarStylist } from '@/lib/claude';
import { listarPecas } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';
import type { Fala } from '@/lib/tipos';
import { disponivel, ehUso } from '@/lib/uso';

export const maxDuration = 120;
/** A conversa fica na tela e vem inteira a cada pedido. Daqui só seguem as últimas falas, sempre começando pela pessoa. */
function lerConversa(v: unknown): Fala[] {
  const falas = (Array.isArray(v) ? v : []).slice(-11).map((f): Fala => (typeof f?.eu === 'string' ? { eu: texto(f.eu, 500) } : {
    mensagem: texto(f?.mensagem, 800), atalhos: [],
    looks: (Array.isArray(f?.looks) ? f.looks : []).slice(0, 3).filter((l: any) => ehUso(l?.uso)).map((l: any) => ({ nome: texto(l.nome, 80), uso: l.uso, pecas: ids(l.pecas), motivo: texto(l.motivo, 300) })),
  }));
  return falas.slice(Math.max(0, falas.findIndex((f) => 'eu' in f)));
}
export const POST = (req: Request) => rota(async () => {
  const d = await req.json();
  const conversa = lerConversa(d.conversa), ultima = conversa[conversa.length - 1];
  if (!ultima || !('eu' in ultima) || conversa.some((f) => 'eu' in f && !f.eu)) return ruim('Escreva o que você precisa.');
  const [todas, q] = await Promise.all([listarPecas(), acesso()]);
  const dela = todas.filter((p) => (p.dono || q.primeiro) === q.para(d.dono)), base = dela.filter(disponivel);
  if (base.length < 2) return ruim('Há poucas peças disponíveis neste armário para montar um look.');
  return NextResponse.json(await conversarStylist(base, conversa, {
    dia: dataValida(d.dia) || new Date().toISOString().slice(0, 10), estacao: texto(d.estacao, 20),
    lavando: dela.filter((p) => p.status.includes('Na lavanderia')).slice(0, 40).map((p) => [p.categoria, p.marca, p.cores[0]].filter(Boolean).join(' ')),
  }));
});
