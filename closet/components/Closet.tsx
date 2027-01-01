'use client';
import { useMemo, useState } from 'react';
import type { Peca } from '@/lib/tipos';
import { USOS, impermeabiliza, usosDe } from '@/lib/uso';
import FormPeca from './FormPeca';
import { Miniatura, acha, haQuanto, useCloset } from './ui';

const ORDEM = ['Agasalho', 'Parte de cima', 'Vestido', 'Calça', 'Saia', 'Sapato', 'Bolsa', 'Chapéu', 'Joias', 'Outros itens'];
const AGRUPAR: Record<string, (p: Peca) => string[]> = {
  Grupo: (p) => [p.grupo], Tipo: (p) => [p.categoria], Cor: (p) => p.cores.slice(0, 1), Marca: (p) => [p.marca],
  Estação: (p) => p.estacoes, Uso: (p) => usosDe(p),
};

export default function Closet() {
  const { dados, dono, donoDe } = useCloset();
  const [busca, setBusca] = useState('');
  const [uso, setUso] = useState('');
  const [estacao, setEstacao] = useState('');
  const [situacao, setSituacao] = useState('');
  const [vista, setVista] = useState<'armario' | 'grade'>('armario');
  const [por, setPor] = useState('Grupo');
  const [aberta, setAberta] = useState<Peca | 'nova' | null>(null);

  const vis = useMemo(() => dados.pecas.filter((p) =>
    (!dono || donoDe(p) === dono) && (!uso || usosDe(p).includes(uso)) && (!estacao || p.estacoes.includes(estacao)) && acha(p, busca)
    && (situacao === 'Arquivadas' ? p.status.includes('Arquivado') : !p.status.includes('Arquivado'))
    && (situacao !== 'Na lavanderia' || p.status.includes('Na lavanderia'))
    && (situacao !== 'Sem impermeabilização' || (impermeabiliza(p) && !p.impermeabilizado))
  ), [dados.pecas, dono, donoDe, uso, estacao, busca, situacao]);

  const trilhos = useMemo(() => {
    const m = new Map<string, Peca[]>();
    for (const p of vis) for (const k of AGRUPAR[por](p).filter(Boolean).concat(AGRUPAR[por](p).some(Boolean) ? [] : ['Sem classificação'])) m.set(k, [...(m.get(k) ?? []), p]);
    const pos = (k: string) => (k === 'Sem classificação' ? 99 : por === 'Grupo' ? (ORDEM.indexOf(k) + 1 || 50) : 0);
    return [...m].sort(([a, x], [b, y]) => pos(a) - pos(b) || y.length - x.length);
  }, [vis, por]);

  const cartao = (p: Peca) => (
    <button type="button" key={p.id} className="peca" onClick={() => setAberta(p)}>
      <Miniatura p={p}>{p.status.includes('Na lavanderia') && <b className="selo">Na lavanderia</b>}</Miniatura>
      <span className="nome">{p.nome}</span>
      <small>{[p.tamanho && `Tam. ${p.tamanho}`, impermeabiliza(p) && p.impermeabilizado && `Impermeabilizado ${haQuanto(p.impermeabilizado)}`].filter(Boolean).join(' · ')}</small>
    </button>
  );

  return (
    <>
      <div className="filtros">
        <input id="busca" type="search" placeholder="Buscar por peça, marca, cor, tamanho…" aria-label="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="selecoes">
        <select id="f-uso" aria-label="Uso" value={uso} onChange={(e) => setUso(e.target.value)}><option value="">Todo uso</option>{USOS.map((u) => <option key={u}>{u}</option>)}</select>
        <select id="f-estacao" aria-label="Estação" value={estacao} onChange={(e) => setEstacao(e.target.value)}><option value="">Toda estação</option>{dados.opcoes.estacoes.map((u) => <option key={u}>{u}</option>)}</select>
        <select id="f-situacao" aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Toda situação</option>{['Na lavanderia', 'Sem impermeabilização', 'Arquivadas'].map((u) => <option key={u}>{u}</option>)}
        </select>
        <select id="f-vista" aria-label="Visualização" value={vista} onChange={(e) => setVista(e.target.value as 'armario')}><option value="armario">Ver armário</option><option value="grade">Ver grade</option></select>
        {vista === 'armario' && <select id="f-por" aria-label="Agrupar por" value={por} onChange={(e) => setPor(e.target.value)}>{Object.keys(AGRUPAR).map((k) => <option key={k} value={k}>Por {k.toLowerCase()}</option>)}</select>}
        </div>
        <button type="button" className="cheio" onClick={() => setAberta('nova')}>Registrar peça</button>
      </div>
      {!vis.length ? (
        <div className="vazio"><p>{dados.pecas.length && (busca || uso || estacao || situacao) ? 'Nenhuma peça com esses filtros.' : 'Este closet ainda está vazio. Registre a primeira peça com uma foto.'}</p></div>
      ) : vista === 'grade' ? <div className="grade">{vis.map(cartao)}</div> : (
        <div className="armario">{trilhos.map(([k, ps]) => (
          <section key={k}><h2>{k} <small>{ps.length}</small></h2><div className="trilho">{ps.map(cartao)}</div></section>
        ))}</div>
      )}
      {aberta && <FormPeca key={aberta === 'nova' ? 'nova' : aberta.id} peca={aberta === 'nova' ? null : aberta} onFechar={() => setAberta(null)} />}
    </>
  );
}
