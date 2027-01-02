'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dados, Peca } from '@/lib/tipos';
import { Acao, Contexto, api, msg } from './ui';
import { Icone, type NomeIcone } from './icones';
import Closet from './Closet';
import FormPeca from './FormPeca';
import Looks from './Looks';
import Viagens from './Viagens';
import Lavanderia from './Lavanderia';
import Pessoas from './Pessoas';

const ABAS: [string, NomeIcone][] = [['Closet', 'cabide'], ['Looks', 'look'], ['Viagens', 'mala'], ['Lavanderia', 'lavanderia']];
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } };

export default function App() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState('Closet');
  const [dono, setDono] = useState('');
  const [pessoas, setPessoas] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [semente, setSemente] = useState<Peca | null>(null); // peça que abre um look novo
  const [portas, setPortas] = useState<'fechadas' | 'abrindo' | ''>('fechadas');
  const [aviso, setAviso] = useState('');

  const recarregar = useCallback(() => { setErro(''); api<Dados>('/api/dados').then(setDados, (e) => setErro(msg(e))); }, []);
  useEffect(() => {
    try { setDono(localStorage.getItem('dono') ?? ''); } catch { /* idem */ }
    const ir = () => { const a = ABAS.find(([x]) => x.toLowerCase() === location.hash.slice(1)); setAba(a?.[0] ?? 'Closet'); scrollTo(0, 0); };
    ir(); addEventListener('hashchange', ir);
    recarregar();
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
    return () => removeEventListener('hashchange', ir);
  }, [recarregar]);
  useEffect(() => { if (aviso) { const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); } }, [aviso]);
  useEffect(() => { if (dados) { setPortas((p) => p && 'abrindo'); const t = setTimeout(() => setPortas(''), 800); return () => clearTimeout(t); } }, [!dados]);

  const nomes = dados?.pessoas.map((p) => p.nome) ?? [];
  const ativo = nomes.includes(dono) ? dono : '';
  const primeiro = nomes[0] ?? '';
  const ctx = useMemo(() => dados && ({
    dados, dono: ativo, recarregar, avisar: setAviso,
    mudar: (f: (d: Dados) => Dados) => setDados((d) => d && f(d)),
    donoDe: (x: { dono: string }) => x.dono || primeiro, // peças antigas, sem dono, são da primeira pessoa cadastrada
    registrar: () => setRegistrando(true),
    montarCom: (p: Peca) => { setSemente(p); location.hash = 'looks'; },
    verAvatares: () => setPessoas(true),
  }), [dados, ativo, primeiro, recarregar]);

  return (
    <>
      <header className="topo">
        <h1>Closet</h1>
        <nav aria-label="Seções">{ABAS.map(([a, i]) => <a key={a} href={`#${a.toLowerCase()}`} aria-current={aba === a ? 'page' : undefined}><Icone nome={i} />{a}</a>)}</nav>
        {ctx && (
          <div className="quem">
            {nomes.length > 1 && <select id="quem" aria-label="De quem é o closet" value={ativo} onChange={(e) => { setDono(e.target.value); guardar('dono', e.target.value); }}>
              <option value="">Todos</option>{nomes.map((n) => <option key={n}>{n}</option>)}
            </select>}
            <Acao icone="pessoa" onClick={() => setPessoas(true)}>Avatar</Acao>
            <Acao icone="mais" className="cheio registrar" aria-label="Registrar peça" onClick={() => setRegistrando(true)}><span>Registrar<i> peça</i></span></Acao>
          </div>
        )}
      </header>
      <main className={aba === 'Closet' ? 'tudo' : ''}>
        {ctx && (
          <Contexto.Provider value={ctx}>
            {aba === 'Closet' && <Closet />}
            {aba === 'Looks' && <Looks semente={semente} onUsada={() => setSemente(null)} />}
            {aba === 'Viagens' && <Viagens />}
            {aba === 'Lavanderia' && <Lavanderia />}
            {pessoas && <Pessoas onFechar={() => setPessoas(false)} />}
            {registrando && <FormPeca peca={null} onFechar={() => setRegistrando(false)} />}
          </Contexto.Provider>
        )}
      </main>
      {portas && (
        <div className={`portas ${portas}`}>
          <i aria-hidden="true" /><i aria-hidden="true" />
          <div className="placa"><b>Closet</b>{erro
            ? <><p role="alert">{erro}</p><button type="button" className="cheio" onClick={recarregar}>Tentar de novo</button></>
            : <p role="status">Abrindo o armário…</p>}</div>
        </div>
      )}
      <div className="aviso" role="status">{aviso && <span>{aviso}</span>}</div>
    </>
  );
}
