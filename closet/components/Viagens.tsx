'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Peca, Viagem } from '@/lib/tipos';
import { Acao, Confirmar, Folha, Miniatura, Nome, Seletor, Tira, Vazio, api, dataBR, hojeISO, msg, useCloset, useSaida } from './ui';
import { useTela } from './voltar';

const periodo = (v: Viagem) => [v.ida, v.volta].filter(Boolean).map(dataBR).join(' a ');
const progresso = (v: Viagem) => ({ prontos: v.naMala.length + v.checklist.filter((i) => i.ok).length, total: v.pecas.length + v.checklist.length });

export default function Viagens() {
  const { dados, mudar, dono, donoDe } = useCloset();
  const [aberta, setAberta] = useState('');
  const [nova, setNova] = useState(false);
  const v = dados.viagens.find((x) => x.id === aberta);
  if (v) return <Mala key={v.id} inicial={v} onFechar={() => setAberta('')} />;
  const hoje = hojeISO();
  const vis = dados.viagens.filter((x) => !dono || donoDe(x) === dono)
    .sort((a, b) => Number((a.volta || a.ida || '9') < hoje) - Number((b.volta || b.ida || '9') < hoje) || (a.ida || '9').localeCompare(b.ida || '9'));
  const criar = <Acao icone="mais" className="cheio" onClick={() => setNova(true)}>Nova viagem</Acao>;
  return (
    <>
      <div className="barra"><h2>Viagens</h2>{vis.length > 0 && criar}</div>
      {!vis.length ? <Vazio titulo="Nenhuma viagem ainda" texto="Crie a viagem com destino e datas. O app sugere a mala e o checklist.">{criar}</Vazio> : (
        <div className="pastas">{vis.map((x) => { const { prontos, total } = progresso(x); return (
          <button type="button" key={x.id} className="pasta" onClick={() => setAberta(x.id)}>
            <Tira pecas={x.pecas.map((id) => dados.pecas.find((p) => p.id === id))} />
            <h3>{x.nome}</h3><span>{[x.destino, periodo(x)].filter(Boolean).join(', ')}</span>
            {total ? <><progress value={prontos} max={total} aria-hidden="true" /><small>{prontos} de {total} prontos</small></> : <small>Mala ainda vazia</small>}
          </button>
        ); })}</div>
      )}
      {nova && <NovaViagem onFechar={() => setNova(false)} onPronta={(x) => { mudar((d) => ({ ...d, viagens: [x, ...d.viagens] })); setNova(false); setAberta(x.id); }} />}
    </>
  );
}

function Campos({ v, por }: { v: Pick<Viagem, 'nome' | 'destino' | 'ida' | 'volta' | 'programacao'>; por: (p: Partial<Viagem>) => void }) {
  return (
    <div className="campos">
      <label className="campo" htmlFor="v-nome"><span>Nome</span><input id="v-nome" value={v.nome} placeholder="Ex.: Férias de julho" onChange={(e) => por({ nome: e.target.value })} /></label>
      <label className="campo" htmlFor="v-destino"><span>Destino</span><input id="v-destino" value={v.destino} onChange={(e) => por({ destino: e.target.value })} /></label>
      <label className="campo" htmlFor="v-ida"><span>Ida</span><input id="v-ida" type="date" value={v.ida} onChange={(e) => por({ ida: e.target.value, volta: v.volta })} /></label>
      <label className="campo" htmlFor="v-volta"><span>Volta</span><input id="v-volta" type="date" min={v.ida} value={v.volta} onChange={(e) => por({ ida: v.ida, volta: e.target.value })} /></label>
      <label className="campo inteiro" htmlFor="v-prog"><span>O que vai fazer lá</span><textarea id="v-prog" rows={2} value={v.programacao} placeholder="Ex.: 2 reuniões, praia, um jantar formal, academia" onChange={(e) => por({ programacao: e.target.value })} /></label>
    </div>
  );
}

function NovaViagem({ onFechar, onPronta }: { onFechar: () => void; onPronta: (v: Viagem) => void }) {
  const { dados, dono } = useCloset();
  const [f, setF] = useState({ nome: '', destino: '', ida: '', volta: '', programacao: '', dono: dono || dados.pessoas[0]?.nome || '' });
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  const [fechar, pergunta] = useSaida(!!(f.nome + f.destino + f.ida + f.volta + f.programacao).trim(), onFechar, 'Esta viagem ainda não foi criada.');
  return (
    <Folha titulo="Nova viagem" onFechar={() => { if (!indo) fechar(); }} rodape={<button type="button" className="cheio" disabled={indo || !(f.nome.trim() || f.destino.trim())} onClick={async () => {
      setIndo(true); setErro('');
      try { onPronta(await api('/api/viagens', { json: f })); } catch (e) { setErro(msg(e)); setIndo(false); }
    }}>{indo ? 'Criando…' : 'Criar viagem'}</button>}>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {dados.pessoas.length > 1 && <label htmlFor="v-dono">Mala de quem<select id="v-dono" value={f.dono} onChange={(e) => setF({ ...f, dono: e.target.value })}>{dados.pessoas.map((p) => <option key={p.id}>{p.nome}</option>)}</select></label>}
      <Campos v={f} por={(p) => setF({ ...f, ...p })} />
      {pergunta}
    </Folha>
  );
}

/** Guarda na tela na hora e grava no Notion logo depois, uma gravação por vez. */
function useGravacao(id: string) {
  const pend = useRef<Partial<Viagem>>({});
  const fila = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [erro, setErro] = useState('');
  const [gravando, setGravando] = useState(false);
  const enviar = useCallback(async () => {
    clearTimeout(timer.current);
    if (fila.current || !Object.keys(pend.current).length) return;
    fila.current = true; setGravando(true);
    let ok = true;
    while (ok && Object.keys(pend.current).length) {
      const lote = pend.current; pend.current = {};
      try { await api('/api/viagens', { json: { id, ...lote } }); setErro(''); } catch (e) { pend.current = { ...lote, ...pend.current }; setErro(msg(e)); ok = false; }
    }
    fila.current = false; setGravando(false);
  }, [id]);
  const gravar = useCallback((p: Partial<Viagem>) => { pend.current = { ...pend.current, ...p }; clearTimeout(timer.current); timer.current = setTimeout(enviar, 700); }, [enviar]);
  useEffect(() => {
    const sair = (e: BeforeUnloadEvent) => { if (fila.current || Object.keys(pend.current).length) { enviar(); e.preventDefault(); } };
    addEventListener('beforeunload', sair);
    return () => { removeEventListener('beforeunload', sair); enviar(); };
  }, [enviar]);
  return { gravar, enviar, erro, gravando };
}

function Mala({ inicial, onFechar }: { inicial: Viagem; onFechar: () => void }) {
  const { dados, mudar, donoDe, avisar } = useCloset();
  useTela(onFechar);
  const v = inicial;
  const { gravar, enviar, erro: erroGravar, gravando } = useGravacao(v.id);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [obs, setObs] = useState('');
  const [item, setItem] = useState('');
  const [seletor, setSeletor] = useState(false);
  const completa = !!(v.destino.trim() && v.ida && v.volta);
  const [editando, setEditando] = useState(!completa);
  const por = (p: Partial<Viagem>) => { mudar((d) => ({ ...d, viagens: d.viagens.map((x) => (x.id === v.id ? { ...x, ...p } : x)) })); gravar(p); };
  const pecas = v.pecas.map((id) => dados.pecas.find((p) => p.id === id)).filter((p): p is Peca => !!p);
  const minhas = dados.pecas.filter((p) => v.pecas.includes(p.id) || (donoDe(p) === donoDe(v) && !p.status.includes('Arquivado')));
  const looks = dados.looks.filter((l) => donoDe(l) === donoDe(v));
  const definir = (ids: string[]) => por({ pecas: ids, naMala: v.naMala.filter((x) => ids.includes(x)) });
  const { prontos, total } = progresso(v);

  async function sugerir() {
    setIndo(true); setErro('');
    try {
      const r = await api<{ pecas: string[]; checklist: string[]; observacao: string }>('/api/viagens/sugerir', { json: { dono: donoDe(v), destino: v.destino, ida: v.ida, volta: v.volta, programacao: v.programacao } });
      const tem = new Set(v.checklist.map((i) => i.texto.toLowerCase()));
      por({ pecas: [...new Set([...v.pecas, ...r.pecas])], checklist: [...v.checklist, ...r.checklist.filter((t) => !tem.has(t.toLowerCase())).map((texto) => ({ texto, ok: false }))] });
      setObs(r.observacao);
    } catch (e) { setErro(msg(e)); }
    setIndo(false);
  }
  return (
    <div className="mala">
      <div className="barra">
        <Acao icone="voltar" className="leve" onClick={onFechar}>Voltar</Acao>
        <small role="status">{gravando ? 'Salvando…' : ''}</small>
        <Acao icone={editando ? 'certo' : 'editar'} aria-expanded={editando} onClick={() => setEditando(!editando)}>{editando ? 'Pronto' : 'Editar viagem'}</Acao>
      </div>
      {erroGravar && <p className="erro" role="alert">Não salvou: {erroGravar} <button type="button" onClick={enviar}>Tentar de novo</button></p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="resumo">
        <h2>{v.nome || 'Viagem'}</h2>
        {!editando && <p>{[v.destino, periodo(v)].filter(Boolean).join(', ')}{v.programacao && <small>{v.programacao}</small>}</p>}
        {editando && <><Campos v={v} por={por} /><div><Confirmar certeza="Apagar mesmo?" onSim={async () => {
          try { await api(`/api/viagens/${v.id}`, { method: 'DELETE' }); avisar('Viagem na lixeira do Notion.'); onFechar(); mudar((d) => ({ ...d, viagens: d.viagens.filter((x) => x.id !== v.id) })); } catch (e) { setErro(msg(e)); }
        }}>Apagar viagem</Confirmar></div></>}
        {total > 0 && <label className="progresso" htmlFor="v-prog-barra">{prontos} de {total} prontos<progress id="v-prog-barra" value={prontos} max={total} /></label>}
      </div>
      <div className="duas">
        <section>
          <h3>Roupas da mala</h3>
          <div className="linha">
            <Acao icone="brilho" className={pecas.length ? '' : 'cheio'} disabled={indo || !completa} onClick={sugerir}>{indo ? 'Montando a mala…' : 'Sugerir mala'}</Acao>
            <button type="button" onClick={() => setSeletor(true)}>Escolher peças</button>
            {looks.length > 0 && <select id="v-look" aria-label="Adicionar um look" value="" onChange={(e) => { const l = looks.find((x) => x.id === e.target.value); if (l) definir([...new Set([...v.pecas, ...l.pecas])]); }}><option value="">Adicionar um look…</option>{looks.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select>}
          </div>
          {!completa && <small>Para sugerir a mala, preencha destino, ida e volta.</small>}
          {obs && <p className="nota">{obs}</p>}
          <ul className="lista">{pecas.map((p) => (
            <li key={p.id}>
              <label htmlFor={`m-${p.id}`}><input id={`m-${p.id}`} type="checkbox" checked={v.naMala.includes(p.id)} onChange={(e) => por({ naMala: e.target.checked ? [...v.naMala, p.id] : v.naMala.filter((x) => x !== p.id) })} />
                <Miniatura p={p} /><Nome p={p}>{p.status.includes('Na lavanderia') && <em>Na lavanderia{p.lavanderiaAte && ` até ${dataBR(p.lavanderiaAte)}`}</em>}</Nome></label>
              <button type="button" className="leve" aria-label={`Tirar ${p.nome} da mala`} onClick={() => definir(v.pecas.filter((x) => x !== p.id))}>Tirar</button>
            </li>
          ))}</ul>
          {!pecas.length && <p className="nada">A mala está vazia. Peça uma sugestão ou escolha as peças.</p>}
        </section>
        <section>
          <h3>Checklist</h3>
          <form className="linha" onSubmit={(e) => { e.preventDefault(); if (item.trim()) { por({ checklist: [...v.checklist, { texto: item.trim().slice(0, 150), ok: false }] }); setItem(''); } }}>
            <input id="v-item" className="cresce" aria-label="Novo item" placeholder="Ex.: passaporte, carregador" value={item} onChange={(e) => setItem(e.target.value)} /><button disabled={!item.trim() || v.checklist.length >= 100}>Adicionar</button>
          </form>
          <ul className="lista">{v.checklist.map((i, n) => (
            <li key={`${n}-${i.texto}`}>
              <label htmlFor={`c-${n}`}><input id={`c-${n}`} type="checkbox" checked={i.ok} onChange={(e) => por({ checklist: v.checklist.map((x, k) => (k === n ? { ...x, ok: e.target.checked } : x)) })} /><span>{i.texto}</span></label>
              <button type="button" className="leve" aria-label={`Tirar ${i.texto}`} onClick={() => por({ checklist: v.checklist.filter((_, k) => k !== n) })}>Tirar</button>
            </li>
          ))}</ul>
        </section>
      </div>
      {seletor && <Seletor titulo="Peças para a mala" pecas={minhas} marcadas={v.pecas} onFechar={() => setSeletor(false)} onPronto={(ids) => { definir(ids); setSeletor(false); }} />}
    </div>
  );
}
