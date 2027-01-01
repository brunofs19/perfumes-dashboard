'use client';
import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { SEM_PROVADOR, type Look, type Peca, type Posicao } from '@/lib/tipos';
import { USOS, disponivel, usosDe } from '@/lib/uso';
import { Chips, Confirmar, Folha, Miniatura, acha, api, estacaoAgora, msg, urlFoto, useCloset, useUrl } from './ui';

type NoQuadro = Posicao & { id: string };
type Ideia = { nome: string; pecas: string[]; motivo: string };
const LUGAR: Record<string, [number, number, number]> = {
  Chapéu: [38, 0, 22], 'Parte de cima': [10, 14, 42], Agasalho: [48, 12, 44], Calça: [22, 48, 38], Saia: [22, 48, 38],
  Vestido: [25, 15, 50], Sapato: [55, 74, 28], Joias: [4, 60, 16], Bolsa: [68, 52, 26],
};
const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const lugarDe = (p: Peca, outros: number): NoQuadro => {
  const [x, y, l] = LUGAR[p.grupo] ?? [4, 4, 18];
  return { id: p.id, x: entre(x + outros * 7, 0, 100 - l), y: entre(y + outros * 6, 0, 88), l };
};
const arrumar = (ps: Peca[]) => ps.map((p, i) => lugarDe(p, ps.slice(0, i).filter((q) => q.grupo === p.grupo).length));
const fotoDe = (p: Peca) => urlFoto(p, p.foto ?? p.original, true, p.foto ? 'foto' : 'original');

function Previa({ look, pecas }: { look: Look; pecas: Map<string, Peca> }) {
  if (look.foto) return <span className="quadro previa"><img className="vestido" src={urlFoto(look, look.foto)} alt={look.nome} loading="lazy" /></span>;
  return (
    <span className="quadro previa">
      {look.pecas.map((id, i) => {
        const p = pecas.get(id);
        if (!p) return null;
        const m = look.montagem[i] ?? lugarDe(p, 0);
        return <img key={id} src={fotoDe(p)} alt={p.nome} loading="lazy" style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.l}%` }} />;
      })}
    </span>
  );
}

export default function Looks() {
  const { dados, dono, donoDe } = useCloset();
  const [aberto, setAberto] = useState<Look | 'novo' | null>(null);
  const [uso, setUso] = useState('');
  const mapa = useMemo(() => new Map(dados.pecas.map((p) => [p.id, p])), [dados.pecas]);
  if (aberto) return <Montador look={aberto === 'novo' ? null : aberto} onFechar={() => setAberto(null)} />;
  const vis = dados.looks.filter((l) => (!dono || donoDe(l) === dono) && (!uso || l.uso === uso));
  return (
    <>
      <div className="filtros"><Chips nome="Uso" opcoes={USOS} valor={uso} onMudar={setUso} vazio="Todos" /><button type="button" className="cheio" onClick={() => setAberto('novo')}>Montar look</button></div>
      {!vis.length ? <div className="vazio"><p>Nenhum look {uso ? `de ${uso}` : 'salvo'} ainda. Arraste peças para o quadro ou peça uma sugestão.</p></div> : (
        <div className="grade looks">{vis.map((l) => (
          <button type="button" key={l.id} className="peca" onClick={() => setAberto(l)}>
            <Previa look={l} pecas={mapa} /><span className="nome">{l.nome}</span><small>{[l.uso, `${l.pecas.length} peças`].filter(Boolean).join(' · ')}</small>
          </button>
        ))}</div>
      )}
    </>
  );
}

function Montador({ look, onFechar }: { look: Look | null; onFechar: () => void }) {
  const { dados, mudar, dono: ativo, donoDe, avisar } = useCloset();
  const mapa = useMemo(() => new Map(dados.pecas.map((p) => [p.id, p])), [dados.pecas]);
  const [dono, setDono] = useState(look ? donoDe(look) : ativo || dados.pessoas[0]?.nome || '');
  const [uso, setUso] = useState(look?.uso || 'Lazer');
  const [nome, setNome] = useState(look?.nome ?? '');
  const [itens, setItens] = useState<NoQuadro[]>(() => (look ? look.pecas.flatMap((id, i) => {
    const p = mapa.get(id);
    return p ? [{ ...(look.montagem[i] ?? lugarDe(p, 0)), id }] : [];
  }) : []));
  const [ativoId, setAtivoId] = useState('');
  const [grupo, setGrupo] = useState('');
  const [busca, setBusca] = useState('');
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoVelha, setFotoVelha] = useState(false); // as peças mudaram depois da foto salva
  const [vestindo, setVestindo] = useState(false);
  const [verAvatar, setVerAvatar] = useState(false);
  const [sugerir, setSugerir] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [arraste, setArraste] = useState<{ p: Peca; x: number; y: number } | null>(null);
  const quadro = useRef<HTMLDivElement>(null);
  const pega = useRef<{ x0: number; y0: number; dx: number; dy: number; moveu: boolean } | null>(null);
  const arrastou = useRef(false);
  const versao = useRef(0);
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => { raiz.current?.scrollIntoView(); }, []); // no celular, quadro e arara cabem juntos na tela

  const noLook = new Set(itens.map((i) => i.id));
  const pecas = itens.map((i) => mapa.get(i.id)!).filter(Boolean);
  const fora = pecas.filter((p) => !usosDe(p).includes(uso));
  const lavando = pecas.filter((p) => p.status.includes('Na lavanderia'));
  const paleta = dados.pecas.filter((p) => donoDe(p) === dono && disponivel(p) && usosDe(p).includes(uso));
  const grupos = [...new Set(paleta.map((p) => p.grupo).filter(Boolean))];
  const vis = paleta.filter((p) => (!grupo || p.grupo === grupo) && acha(p, busca));
  const pessoa = dados.pessoas.find((p) => p.nome === dono);
  const vestiveis = pecas.filter((p) => !SEM_PROVADOR.test(`${p.categoria} ${p.subtipos.join(' ')}`));

  const trocou = () => { versao.current++; setFoto(null); setFotoVelha(true); setVerAvatar(false); };
  const por = (p: Peca, em?: { x: number; y: number }) => {
    if (noLook.has(p.id) || itens.length >= 20) return;
    const base = lugarDe(p, pecas.filter((q) => q.grupo === p.grupo).length);
    setItens([...itens, em ? { ...base, x: entre(em.x - base.l / 2, 0, 100 - base.l), y: entre(em.y - base.l / 2, 0, 88) } : base]);
    setAtivoId(p.id); trocou();
  };
  const tirar = (id: string) => { setItens((l) => l.filter((i) => i.id !== id)); setAtivoId(''); trocou(); };
  const tamanho = (id: string, k: number) => setItens((l) => l.map((i) => (i.id === id ? { ...i, l: entre(i.l * k, 8, 80) } : i)));
  const noQuadro = (e: { clientX: number; clientY: number }) => {
    const r = quadro.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const dentro = (q: { x: number; y: number }, folga = 0) => q.x > -folga && q.x < 100 + folga && q.y > -folga && q.y < 100 + folga;

  // Da arara para o quadro. Na horizontal o dedo rola a arara; na vertical leva a peça.
  const daArara = (p: Peca) => ({
    onPointerDown: (e: PE<HTMLButtonElement>) => { arrastou.current = false; pega.current = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moveu: false }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: PE) => {
      const g = pega.current;
      if (!g || (!g.moveu && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 8)) return;
      g.moveu = true; arrastou.current = true; setArraste({ p, x: e.clientX, y: e.clientY });
    },
    onPointerUp: (e: PE) => {
      if (pega.current?.moveu) { const q = noQuadro(e); if (dentro(q)) por(p, q); }
      pega.current = null; setArraste(null);
    },
    onPointerCancel: () => { pega.current = null; setArraste(null); },
    onClick: () => { if (arrastou.current) { arrastou.current = false; return; } if (noLook.has(p.id)) tirar(p.id); else por(p); },
  });
  const noBoard = (i: NoQuadro) => ({
    onPointerDown: (e: PE<HTMLElement>) => {
      const q = noQuadro(e); setAtivoId(i.id);
      pega.current = { x0: 0, y0: 0, dx: q.x - i.x, dy: q.y - i.y, moveu: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PE) => {
      const g = pega.current; if (!g) return;
      const q = noQuadro(e);
      setItens((l) => l.map((x) => (x.id === i.id ? { ...x, x: q.x - g.dx, y: q.y - g.dy } : x)));
    },
    onPointerUp: (e: PE) => {
      if (!pega.current) return;
      pega.current = null;
      if (!dentro(noQuadro(e), 2)) tirar(i.id);
      else setItens((l) => l.map((x) => (x.id === i.id ? { ...x, x: entre(x.x, -5, 95 - x.l / 2), y: entre(x.y, -3, 90) } : x)));
    },
    onPointerCancel: () => { pega.current = null; },
    onKeyDown: (e: React.KeyboardEvent) => {
      const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
      if (d) { e.preventDefault(); setItens((l) => l.map((x) => (x.id === i.id ? { ...x, x: entre(x.x + d[0], 0, 95), y: entre(x.y + d[1], 0, 90) } : x))); }
      if (e.key === 'Delete' || e.key === 'Backspace') tirar(i.id);
    },
  });

  async function vestir() {
    setVestindo(true); setErro(''); setVerAvatar(true);
    const v = versao.current;
    try {
      const b = await api<Blob>('/api/provar', { json: { pessoa: pessoa!.id, pecas: vestiveis.slice(0, 8).map((p) => p.id) } });
      if (v === versao.current) setFoto(b); // se as peças mudaram no meio, a imagem já não vale
    } catch (e) { setErro(msg(e)); setVerAvatar(false); }
    setVestindo(false);
  }
  async function salvar() {
    setSalvando(true); setErro('');
    try {
      const form = new FormData();
      form.append('dados', JSON.stringify({
        id: look?.id, nome: nome.trim() || `Look de ${uso}`, dono, uso, pecas: itens.map((i) => i.id),
        montagem: itens.map(({ x, y, l }) => ({ x, y, l })), tirarFoto: fotoVelha,
      }));
      if (foto) form.append('foto', foto, 'look.webp');
      const r = await api<Look>('/api/looks', { form });
      mudar((d) => ({ ...d, looks: look ? d.looks.map((x) => (x.id === r.id ? r : x)) : [r, ...d.looks] }));
      avisar('Look salvo.'); onFechar();
    } catch (e) { setErro(msg(e)); setSalvando(false); }
  }
  async function apagar() {
    setSalvando(true);
    try { await api(`/api/looks/${look!.id}`, { method: 'DELETE' }); mudar((d) => ({ ...d, looks: d.looks.filter((x) => x.id !== look!.id) })); avisar('Look na lixeira do Notion.'); onFechar(); } catch (e) { setErro(msg(e)); setSalvando(false); }
  }

  const uFoto = useUrl(foto);
  const imgAvatar = uFoto || (!fotoVelha && look?.foto ? urlFoto(look, look.foto, false) : '');
  const at = itens.find((i) => i.id === ativoId), atPeca = at && mapa.get(at.id);
  return (
    <div className="montador" ref={raiz}>
      <div className="filtros">
        <button type="button" className="leve" onClick={onFechar}>Voltar</button>
        {dados.pessoas.length > 1 && <select id="look-dono" aria-label="Para quem" value={dono} onChange={(e) => { setDono(e.target.value); setItens([]); trocou(); }}>{dados.pessoas.map((p) => <option key={p.id}>{p.nome}</option>)}</select>}
        <Chips nome="Uso do look" opcoes={USOS} valor={uso} onMudar={(u) => { setUso(u); setGrupo(''); }} />
        <button type="button" onClick={() => setSugerir(true)}>Pedir sugestão</button>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {fora.length > 0 && <p className="erro" role="alert">{fora.map((p) => p.nome).join(', ')} {fora.length === 1 ? 'não é peça' : 'não são peças'} de {uso}. Tire do quadro para salvar.</p>}
      {lavando.length > 0 && <p className="nota">Na lavanderia agora: {lavando.map((p) => p.nome).join(', ')}.</p>}
      <div className="palco">
        <div className="coluna">
          {verAvatar ? (
            <div className="quadro" aria-busy={vestindo}>{imgAvatar && !vestindo ? <img className="vestido" src={imgAvatar} alt={`Look no avatar de ${dono}`} /> : <p>Vestindo o avatar… leva até um minuto.</p>}</div>
          ) : (
            <div className="quadro" ref={quadro} onPointerDown={(e) => e.target === e.currentTarget && setAtivoId('')}>
              {!itens.length && <p>Arraste as peças da arara para cá, ou toque nelas.</p>}
              {itens.map((i) => { const p = mapa.get(i.id); return p && (
                <button type="button" key={i.id} className="solta" aria-label={`${p.nome}. Use as setas para mover`} aria-pressed={ativoId === i.id} style={{ left: `${i.x}%`, top: `${i.y}%`, width: `${i.l}%` }} {...noBoard(i)}><img src={fotoDe(p)} alt="" draggable={false} /></button>
              ); })}
            </div>
          )}
          <div className="linha ferramentas">
            {at && atPeca && !verAvatar ? <><span className="cresce nome">{atPeca.nome}</span><button type="button" aria-label="Diminuir" onClick={() => tamanho(at.id, 0.87)}>−</button><button type="button" aria-label="Aumentar" onClick={() => tamanho(at.id, 1.15)}>+</button><button type="button" onClick={() => tirar(at.id)}>Tirar</button></> : <>
              {(imgAvatar || verAvatar) && <button type="button" onClick={() => setVerAvatar(!verAvatar)}>{verAvatar ? 'Ver quadro' : 'Ver avatar'}</button>}
              {pessoa?.avatar
                ? <button type="button" disabled={vestindo || !vestiveis.length} onClick={vestir}>{vestindo ? 'Vestindo…' : imgAvatar ? 'Vestir de novo' : 'Ver no avatar'}</button>
                : <small>Para vestir o look, envie a foto de {dono} no botão Avatar.</small>}
            </>}
          </div>
        </div>
        <div className="arara">
          <input id="look-busca" type="search" placeholder="Buscar na arara" aria-label="Buscar na arara" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <Chips nome="Grupo" opcoes={grupos} valor={grupo} onMudar={setGrupo} vazio="Tudo" />
          <div className="trilho">
            {vis.map((p) => <button type="button" key={p.id} className="peca" aria-pressed={noLook.has(p.id)} {...daArara(p)}><Miniatura p={p}>{noLook.has(p.id) && <b className="selo">No look</b>}</Miniatura><span className="nome">{p.nome}</span></button>)}
            {!vis.length && <p className="nada">Nenhuma peça de {uso} disponível aqui.</p>}
          </div>
          <div className="linha salvar">
            <label htmlFor="look-nome" className="cresce">Nome do look<input id="look-nome" value={nome} placeholder={`Look de ${uso}`} onChange={(e) => setNome(e.target.value)} /></label>
            <button type="button" className="cheio" disabled={salvando || vestindo || !itens.length || fora.length > 0} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar look'}</button>
            {look && <Confirmar certeza="Apagar mesmo?" disabled={salvando} onSim={apagar}>Apagar</Confirmar>}
          </div>
        </div>
      </div>
      {arraste && <img className="voando" src={fotoDe(arraste.p)} alt="" style={{ left: arraste.x, top: arraste.y }} />}
      {sugerir && <Sugestoes dono={dono} uso={uso} fixas={pecas.filter((p) => !fora.includes(p))} mapa={mapa} onFechar={() => setSugerir(false)}
        onUsar={(i) => { setItens(arrumar(i.pecas.map((id) => mapa.get(id)!).filter(Boolean))); setNome(i.nome); trocou(); setSugerir(false); }} />}
    </div>
  );
}

function Sugestoes({ dono, uso, fixas, mapa, onFechar, onUsar }: { dono: string; uso: string; fixas: Peca[]; mapa: Map<string, Peca>; onFechar: () => void; onUsar: (i: Ideia) => void }) {
  const { dados } = useCloset();
  const [estacao, setEstacao] = useState(estacaoAgora());
  const [pedido, setPedido] = useState('');
  const [usarFixas, setUsarFixas] = useState(true);
  const [ideias, setIdeias] = useState<Ideia[]>([]);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  return (
    <Folha titulo={`Sugestões de ${uso}`} larga onFechar={onFechar}>
      <form className="linha" onSubmit={async (e) => {
        e.preventDefault(); setIndo(true); setErro('');
        try { setIdeias((await api('/api/sugerir', { json: { dono, uso, estacao, pedido, fixas: usarFixas ? fixas.map((p) => p.id) : [] } })).looks); } catch (x) { setErro(msg(x)); }
        setIndo(false);
      }}>
        <label htmlFor="sug-estacao">Estação<select id="sug-estacao" value={estacao} onChange={(e) => setEstacao(e.target.value)}><option value="">Qualquer</option>{dados.opcoes.estacoes.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label htmlFor="sug-pedido" className="cresce">Algum pedido?<input id="sug-pedido" value={pedido} maxLength={300} placeholder="Ex.: jantar ao ar livre, tons claros" onChange={(e) => setPedido(e.target.value)} /></label>
        <button className="cheio" disabled={indo}>{indo ? 'Combinando…' : ideias.length ? 'Sugerir outros' : 'Sugerir'}</button>
      </form>
      {fixas.length > 0 && <label className="marcar" htmlFor="sug-fixas"><input id="sug-fixas" type="checkbox" checked={usarFixas} onChange={(e) => setUsarFixas(e.target.checked)} />Manter as {fixas.length} peças que já estão no quadro</label>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {indo && <p role="status">Combinando cores e peças disponíveis…</p>}
      {ideias.map((i) => (
        <article className="ideia" key={i.pecas.join()}>
          <h3>{i.nome}</h3><p>{i.motivo}</p>
          <div className="trilho">{i.pecas.map((id) => mapa.get(id)).filter((p): p is Peca => !!p).map((p) => <div className="peca" key={p.id}><Miniatura p={p} /><span className="nome">{p.nome}</span></div>)}</div>
          <button type="button" onClick={() => onUsar(i)}>Usar este look</button>
        </article>
      ))}
    </Folha>
  );
}
