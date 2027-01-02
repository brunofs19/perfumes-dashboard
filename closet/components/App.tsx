'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { Dados, LookSugerido, Peca } from '@/lib/tipos';
import { Acao, Contexto, api, msg } from './ui';
import { Icone, type NomeIcone } from './icones';
import { ouvirHistorico, recomecar, reposicionar } from './voltar';
import Closet from './Closet';
import FormPeca from './FormPeca';
import Looks, { type Semente } from './Looks';
import Viagens from './Viagens';
import Lavanderia from './Lavanderia';
import Pessoas from './Pessoas';

const ABAS: [string, NomeIcone][] = [['Closet', 'cabide'], ['Looks', 'look'], ['Viagens', 'mala'], ['Lavanderia', 'lavanderia']];
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } };

export default function App() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState('Closet');
  const [visitadas, setVisitadas] = useState<string[]>([]); // ficam montadas: ao voltar, a busca e a posição são as mesmas
  const [dono, setDono] = useState('');
  const [pessoas, setPessoas] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [semente, setSemente] = useState<Semente | null>(null); // peça do closet a caminho de um look
  const [portas, setPortas] = useState<'fechadas' | 'abrindo' | ''>('fechadas');
  const [aviso, setAviso] = useState('');

  const recarregar = useCallback(() => { setErro(''); api<Dados>('/api/dados').then(setDados, (e) => setErro(msg(e))); }, []);
  useEffect(() => {
    try { setDono(localStorage.getItem('dono') ?? ''); } catch { /* idem */ }
    recarregar();
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
    return ouvirHistorico((h) => { const a = ABAS.find(([x]) => x.toLowerCase() === h)?.[0] ?? 'Closet'; setAba(a); setVisitadas((v) => (v.includes(a) ? v : [...v, a])); });
  }, [recarregar]);
  useLayoutEffect(reposicionar, [aba]);
  useEffect(() => { if (aviso) { const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); } }, [aviso]);
  useEffect(() => { if (dados) { setPortas((p) => p && 'abrindo'); const t = setTimeout(() => setPortas(''), 800); return () => clearTimeout(t); } }, [!dados]);

  const nomes = dados?.pessoas.map((p) => p.nome) ?? [];
  const ativo = dados?.eu || (nomes.includes(dono) ? dono : '');
  const primeiro = dados?.primeiro ?? '';
  const ctx = useMemo(() => dados && ({
    dados, dono: ativo, recarregar, avisar: setAviso,
    mudar: (f: (d: Dados) => Dados) => setDados((d) => d && f(d)),
    donoDe: (x: { dono: string }) => x.dono || primeiro, // peças antigas, sem dono, são da primeira pessoa cadastrada
    registrar: () => setRegistrando(true),
    montarCom: (p: Peca, uso: string) => { setTimeout(() => { location.replace('#looks'); setSemente({ p, uso }); }); }, // espera a folha da peça fechar e fica no lugar dela no histórico
    montarIdeia: (ideia: LookSugerido, dono: string) => { setTimeout(() => { location.replace('#looks'); setSemente({ ideia, dono }); }); },
    verAvatares: () => setPessoas(true),
  }), [dados, ativo, primeiro, recarregar]);

  return (
    <>
      <header className="topo">
        <h1>Closet</h1>
        <nav aria-label="Seções">{ABAS.map(([a, i]) => <a key={a} href={`#${a.toLowerCase()}`} aria-current={aba === a ? 'page' : undefined} onClick={(e) => { if (aba === a) { e.preventDefault(); recomecar(); } }}><Icone nome={i} />{a}</a>)}</nav>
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
      {ctx && (
        <Contexto.Provider value={ctx}>
          {visitadas.map((a) => (
            <main key={a} hidden={a !== aba} className={a === 'Closet' ? 'tudo' : ''}>
              {a === 'Closet' && <Closet />}
              {a === 'Looks' && <Looks semente={semente} onUsada={() => setSemente(null)} />}
              {a === 'Viagens' && <Viagens />}
              {a === 'Lavanderia' && <Lavanderia />}
            </main>
          ))}
          {pessoas && <Pessoas onFechar={() => setPessoas(false)} />}
          {registrando && <FormPeca peca={null} onFechar={() => setRegistrando(false)} />}
        </Contexto.Provider>
      )}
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
