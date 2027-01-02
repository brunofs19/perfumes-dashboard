'use client';
import { useState } from 'react';
import type { Contagem, Peca } from '@/lib/tipos';
import { Acao, api, hojeISO, msg, useCloset } from './ui';

/** Como cada contador estava antes do uso de hoje. Vale enquanto o app está aberto, para desfazer um toque sem querer. */
const antes = new Map<string, Contagem>();

/** Soma o uso de hoje na peça, ou em todas as peças do look. Cada peça conta uma vez por dia. */
export default function Usei({ pecas, feito, className = '' }: { pecas: Peca[]; feito: string; className?: string }) {
  const { mudar, avisar } = useCloset();
  const [indo, setIndo] = useState(false);
  const hoje = hojeISO(), falta = pecas.filter((p) => p.ultimoUso !== hoje), volta = pecas.flatMap((p) => { const a = antes.get(p.id); return a && a.usos + 1 === p.usos ? a : []; });
  async function mandar() {
    setIndo(true);
    try {
      const r = await api<{ pecas: Peca[] }>('/api/pecas/usar', { json: falta.length ? { pecas: falta.map((p) => p.id), dia: hoje } : { voltar: volta } });
      if (falta.length) falta.forEach(({ id, usos, ultimoUso }) => antes.set(id, { id, usos, ultimoUso })); else volta.forEach((c) => antes.delete(c.id));
      mudar((d) => ({ ...d, pecas: d.pecas.map((p) => r.pecas.find((x) => x.id === p.id) ?? p) }));
      if (pecas.length > 1) avisar(falta.length ? `Uso de hoje somado em ${falta.length} ${falta.length === 1 ? 'peça' : 'peças'}.` : 'Uso de hoje desfeito.');
    } catch (e) { avisar(msg(e)); }
    setIndo(false);
  }
  if (!falta.length && !volta.length) return <Acao icone="certo" disabled>{feito}</Acao>;
  return falta.length
    ? <Acao icone="certo" className={className} disabled={indo} onClick={mandar}>{indo ? 'Somando…' : 'Usei hoje'}</Acao>
    : <button type="button" disabled={indo} onClick={mandar}>{indo ? 'Desfazendo…' : 'Desfazer uso'}</button>;
}
