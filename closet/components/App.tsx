'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dados } from '@/lib/tipos';
import { Contexto, api, msg } from './ui';
import Closet from './Closet';
import Looks from './Looks';
import Viagens from './Viagens';
import Lavanderia from './Lavanderia';
import Pessoas from './Pessoas';

const ABAS = ['Closet', 'Looks', 'Viagens', 'Lavanderia'] as const;
type Aba = (typeof ABAS)[number];
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } };

export default function App() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState<Aba>('Closet');
  const [dono, setDono] = useState('');
  const [pessoas, setPessoas] = useState(false);
  const [aviso, setAviso] = useState('');

  const recarregar = useCallback(() => { setErro(''); api<Dados>('/api/dados').then(setDados, (e) => setErro(msg(e))); }, []);
  useEffect(() => {
    try { setDono(localStorage.getItem('dono') ?? ''); } catch { /* idem */ }
    const ir = () => { const a = ABAS.find((x) => x.toLowerCase() === location.hash.slice(1)); setAba(a ?? 'Closet'); };
    ir(); addEventListener('hashchange', ir);
    recarregar();
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
    return () => removeEventListener('hashchange', ir);
  }, [recarregar]);
  useEffect(() => { if (aviso) { const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); } }, [aviso]);

  const nomes = dados?.pessoas.map((p) => p.nome) ?? [];
  const ativo = nomes.includes(dono) ? dono : '';
  const primeiro = nomes[0] ?? '';
  const ctx = useMemo(() => dados && ({
    dados, dono: ativo, recarregar, avisar: setAviso,
    mudar: (f: (d: Dados) => Dados) => setDados((d) => d && f(d)),
    donoDe: (x: { dono: string }) => x.dono || primeiro, // peças antigas, sem dono, são da primeira pessoa cadastrada
  }), [dados, ativo, primeiro, recarregar]);

  return (
    <>
      <header className="topo">
        <h1>Closet</h1>
        <nav aria-label="Seções">{ABAS.map((a) => <a key={a} href={`#${a.toLowerCase()}`} aria-current={aba === a ? 'page' : undefined}>{a}</a>)}</nav>
        {ctx && (
          <div className="quem">
            <select id="quem" aria-label="De quem é o closet" value={ativo} onChange={(e) => { setDono(e.target.value); guardar('dono', e.target.value); }}>
              <option value="">Todos</option>{nomes.map((n) => <option key={n}>{n}</option>)}
            </select>
            <button type="button" onClick={() => setPessoas(true)}>Avatar</button>
          </div>
        )}
      </header>
      <main>
        {erro && <div className="vazio"><p role="alert">{erro}</p><button type="button" className="cheio" onClick={recarregar}>Tentar de novo</button></div>}
        {!dados && !erro && <div className="vazio" aria-busy="true"><p>Abrindo o armário…</p></div>}
        {ctx && !erro && (
          <Contexto.Provider value={ctx}>
            {aba === 'Closet' && <Closet />}
            {aba === 'Looks' && <Looks />}
            {aba === 'Viagens' && <Viagens />}
            {aba === 'Lavanderia' && <Lavanderia />}
            {pessoas && <Pessoas onFechar={() => setPessoas(false)} />}
          </Contexto.Provider>
        )}
      </main>
      <div className="aviso" role="status">{aviso && <span>{aviso}</span>}</div>
    </>
  );
}
