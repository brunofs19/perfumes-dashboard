'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { curto, vaosPor, vaosPorTipo } from '@/lib/armario';
import type { Peca } from '@/lib/tipos';
import { USOS, ehUso, impermeabiliza, usosDe } from '@/lib/uso';
import Armario, { Guardada, Lavando } from './Armario';
import FormPeca from './FormPeca';
import Stylist from './Stylist';
import VerPeca from './VerPeca';
import { Tom } from './amostras';
import { Icone } from './icones';
import { Acao, Chips, Folha, Miniatura, Nome, Vazio, acha, useCloset } from './ui';

const AGRUPAR: Record<string, (p: Peca) => string[]> = {
  Tipo: (p) => [p.categoria], Cor: (p) => p.cores.slice(0, 1), Marca: (p) => [p.marca], Estação: (p) => p.estacoes, Uso: (p) => usosDe(p),
};
const SITUACOES = ['Na lavanderia', 'Sem impermeabilização', 'Arquivadas'];
type Lista = 'tipo' | 'cor' | 'marca' | 'estacao';
type Filtro = Record<Lista, string[]> & { situacao: string };
const SEM: Filtro = { tipo: [], cor: [], marca: [], estacao: [], situacao: '' };
const LISTAS: [Lista, string, (p: Peca) => string[]][] = [
  ['tipo', 'Tipo', (p) => [p.categoria]], ['cor', 'Cor', (p) => p.cores], ['estacao', 'Estação', (p) => p.estacoes], ['marca', 'Marca', (p) => [p.marca]],
];
const ler = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } };
const pecas = (n: number) => `${n} ${n === 1 ? 'peça' : 'peças'}`;

/** Passa nos filtros? `menos` ignora uma lista, para contar quantas peças cada opção dela traria. */
const passa = (p: Peca, f: Filtro, menos?: Lista) =>
  LISTAS.every(([k, , de]) => k === menos || !f[k].length || de(p).some((v) => f[k].includes(v)))
  && (f.situacao === 'Arquivadas' ? p.status.includes('Arquivado') : !p.status.includes('Arquivado'))
  && (f.situacao !== 'Na lavanderia' || p.status.includes('Na lavanderia'))
  && (f.situacao !== 'Sem impermeabilização' || (impermeabiliza(p) && !p.impermeabilizado));

export default function Closet() {
  const { dados, dono, donoDe, registrar, montarCom } = useCloset();
  const [busca, setBusca] = useState('');
  const [uso, setUso] = useState(''); // um dos usos ou '' para tudo
  const [f, setF] = useState<Filtro>(SEM);
  const [vista, setVista] = useState('armario');
  const [por, setPor] = useState('Tipo');
  const [filtrando, setFiltrando] = useState(false);
  const [inteiras, setInteiras] = useState<Lista[]>([]); // listas do filtro que estão mostrando todas as opções
  const [vendo, setVendo] = useState('');
  const [editando, setEditando] = useState<{ p: Peca; foto?: File } | null>(null);
  useEffect(() => { setVista(ler('vista', 'armario')); const g = ler('por', 'Tipo'); setPor(g in AGRUPAR ? g : 'Tipo'); }, []);

  const base = useMemo(() => dados.pecas.filter((p) => (!dono || donoDe(p) === dono) && (!uso || usosDe(p).includes(uso)) && acha(p, busca)), [dados.pecas, dono, donoDe, uso, busca]);
  const vis = useMemo(() => base.filter((p) => passa(p, f)), [base, f]);
  // Com uma senha para cada pessoa, a busca mostra também as peças do outro, só para consulta. Dá para buscar pelo nome dele.
  const doOutro = useMemo(() => (dados.eu && busca.trim() ? dados.pecas.filter((p) => donoDe(p) !== dados.eu && (!uso || usosDe(p).includes(uso)) && acha(p, busca, donoDe(p)) && passa(p, f)) : []), [dados, donoDe, uso, busca, f]);
  const vaos = useMemo(() => (por === 'Tipo' ? vaosPorTipo(vis) : vaosPor(vis, AGRUPAR[por])), [vis, por]);
  const ativos = [...LISTAS.flatMap(([k]) => f[k].map((v) => ({ v, tira: () => setF({ ...f, [k]: f[k].filter((x) => x !== v) }) }))), ...(f.situacao ? [{ v: f.situacao, tira: () => setF({ ...f, situacao: '' }) }] : [])];
  const procurando = !!(busca.trim() || uso || ativos.length);
  const limpar = () => { setBusca(''); setUso(''); setF(SEM); };
  const abrir = useCallback((e: React.MouseEvent<HTMLButtonElement>) => setVendo(e.currentTarget.value), []);
  const vista1 = dados.pecas.find((p) => p.id === vendo);

  return (
    <>
      <div className="barra">
        <label className="busca"><Icone nome="busca" /><input id="busca" type="search" enterKeyHint="search" placeholder="Buscar peça ou marca" aria-label="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <Chips nome="Uso" opcoes={USOS} valor={uso} onMudar={setUso} vazio="Tudo" />
        <Acao icone="filtro" aria-haspopup="dialog" onClick={() => setFiltrando(true)}>Filtrar{ativos.length > 0 && <b className="conta">{ativos.length}</b>}</Acao>
      </div>
      <Stylist />
      {(procurando || f.situacao) && (
        <div className="ativos">
          <p role="status">{pecas(vis.length)}</p>
          {doOutro.length > 0 && <button type="button" onClick={() => document.getElementById('do-outro')?.scrollIntoView()}>{doOutro.length} no armário de {donoDe(doOutro[0])}<Icone nome="abaixo" /></button>}
          {ativos.map((a) => <button type="button" key={a.v} aria-label={`Tirar o filtro ${a.v}`} onClick={a.tira}>{curto(a.v)}<Icone nome="fechar" /></button>)}
          <button type="button" className="leve" onClick={limpar}>Limpar</button>
        </div>
      )}
      {!vis.length && doOutro.length > 0 ? null : !vis.length ? (procurando
        ? <Vazio titulo="Nenhuma peça encontrada" texto="Tente outra palavra ou tire algum filtro."><button type="button" onClick={limpar}>Limpar busca e filtros</button></Vazio>
        : <Vazio titulo="O armário está vazio" texto="Tire a foto de uma peça. O app trata a imagem e preenche os campos."><Acao icone="mais" className="cheio" onClick={registrar}>Registrar peça</Acao></Vazio>
      ) : vista === 'grade' ? (
        <div className="grade">{vis.map((p) => <button type="button" key={p.id} value={p.id} className="peca cartao" onClick={abrir}><Miniatura p={p}><Lavando p={p} /></Miniatura><Nome p={p} /></button>)}</div>
      ) : <Armario vaos={vaos} abrirGavetas={procurando} cartao={(p) => <Guardada key={p.id} p={p} value={p.id} onClick={abrir} />} />}

      {doOutro.length > 0 && (
        <section id="do-outro" className="do-outro"><h2>No armário de {donoDe(doOutro[0])}<small>Só para consulta</small></h2>
          <div className="grade">{doOutro.map((p) => <button type="button" key={p.id} value={p.id} className="peca cartao" onClick={abrir}><Miniatura p={p}><Lavando p={p} /></Miniatura><Nome p={p} /></button>)}</div>
        </section>
      )}

      {filtrando && (
        <Folha titulo="Filtrar" forma="baixa" onFechar={() => setFiltrando(false)} rodape={<>
          {ativos.length > 0 && <button type="button" className="leve" onClick={() => setF(SEM)}>Limpar</button>}
          <button type="button" className="cheio" onClick={() => setFiltrando(false)}>Ver {pecas(vis.length)}</button>
        </>}>
          {LISTAS.map(([k, t, de]) => {
            const conta = new Map<string, number>();
            for (const p of base) if (passa(p, f, k)) for (const v of de(p)) if (v) conta.set(v, (conta.get(v) ?? 0) + 1);
            for (const v of f[k]) if (!conta.has(v)) conta.set(v, 0);
            const ops = [...conta].sort(([, a], [, b]) => b - a), curta = ops.length > 14 && !inteiras.includes(k);
            return ops.length > 0 && (
              <fieldset key={k} className="opcoes-filtro"><legend>{t}</legend><div className="chips quebra">{ops.filter(([v], i) => !curta || i < 12 || f[k].includes(v)).map(([v, n]) => (
                <button type="button" key={v} aria-pressed={f[k].includes(v)} onClick={() => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })}>{k === 'cor' && <Tom v={v} />}{curto(v)}<small>{n}</small></button>
              ))}{curta && <button type="button" className="leve" onClick={() => setInteiras([...inteiras, k])}>Ver as {ops.length} opções</button>}</div></fieldset>
            );
          })}
          <div className="linha">
            <label className="cresce" htmlFor="f-situacao">Situação<select id="f-situacao" value={f.situacao} onChange={(e) => setF({ ...f, situacao: e.target.value })}><option value="">Todas</option>{SITUACOES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="cresce" htmlFor="f-vista">Mostrar como<select id="f-vista" value={vista} onChange={(e) => { setVista(e.target.value); guardar('vista', e.target.value); }}><option value="armario">Armário</option><option value="grade">Grade</option></select></label>
            {vista === 'armario' && <label className="cresce" htmlFor="f-por">Arrumar por<select id="f-por" value={por} onChange={(e) => { setPor(e.target.value); guardar('por', e.target.value); }}>{Object.keys(AGRUPAR).map((k) => <option key={k}>{k}</option>)}</select></label>}
          </div>
        </Folha>
      )}
      {vista1 && !editando && <VerPeca p={vista1} onFechar={() => setVendo('')} onEditar={(foto) => setEditando({ p: vista1, foto })} onMontar={() => { setVendo(''); montarCom(vista1, ehUso(uso) ? uso : ''); }} />}
      {editando && <FormPeca peca={editando.p} fotoNova={editando.foto} onFechar={(feito) => { setEditando(null); if (feito) setVendo(''); }} />}
    </>
  );
}
