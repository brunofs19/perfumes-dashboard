'use client';
import { useEffect, useMemo, useRef, useState, type PointerEvent as PE, type RefObject } from 'react';
import { jeitoDe, vaosPorTipo } from '@/lib/armario';
import { SEM_PROVADOR, type Look, type LookSugerido, type Peca, type Posicao } from '@/lib/tipos';
import { USOS, disponivel, usosDe } from '@/lib/uso';
import { Guardada, Partes } from './Armario';
import Usei from './Usei';
import { Icone } from './icones';
import { Acao, Chips, Confirmar, Folha, Foto, Nome, Vazio, acha, api, estacaoAgora, fotoDe, msg, urlFoto, useCloset, useSaida, useUrl } from './ui';
import { useTela } from './voltar';

type NoQuadro = Posicao & { id: string };
type Ideia = { nome: string; pecas: string[]; motivo: string };
/** O que vem do closet para um look: uma peça, com o uso que estava filtrado lá ou '', ou um look do stylist. */
export type Semente = { p: Peca; uso: string } | { ideia: LookSugerido; dono: string };
const LUGAR: Record<string, [number, number, number]> = {
  Chapéu: [38, 0, 22], 'Parte de cima': [10, 14, 42], Agasalho: [48, 12, 44], Calça: [22, 48, 38], Saia: [22, 48, 38],
  Vestido: [25, 15, 50], Sapato: [55, 74, 28], Joias: [4, 60, 16], Bolsa: [68, 52, 26],
};
const lookDe = (uso: string) => (uso === 'Casual' ? 'Look casual' : `Look de ${uso}`);
const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const lugarDe = (p: Peca, outros: number): NoQuadro => {
  const [x, y, l] = p.grupo === 'Calça' && jeitoDe(p).escala > 1 ? [28, 44, 27] : LUGAR[p.grupo] ?? [4, 4, 18]; // calça comprida é estreita e alta
  return { id: p.id, x: entre(x + outros * 7, 0, 100 - l), y: entre(y + outros * 6, 0, 88), l };
};
export const arrumar = (ps: Peca[]) => ps.map((p, i) => lugarDe(p, ps.slice(0, i).filter((q) => q.grupo === p.grupo).length));

/** As peças arrumadas no quadro, sem mexer. */
export const Composicao = ({ itens, mapa }: { itens: NoQuadro[]; mapa: Map<string, Peca> }) => (
  <span className="quadro previa">{itens.map((i) => { const p = mapa.get(i.id); return p && <Foto key={i.id} src={fotoDe(p)} alt={p.nome} aviso={false} style={{ left: `${i.x}%`, top: `${i.y}%`, width: `${i.l}%` }} />; })}</span>
);
const itensDe = (look: Look, mapa: Map<string, Peca>): NoQuadro[] => look.pecas.flatMap((id, i) => { const p = mapa.get(id); return p ? [{ ...(look.montagem[i] ?? lugarDe(p, 0)), id }] : []; });

export default function Looks({ semente, onUsada }: { semente: Semente | null; onUsada: () => void }) {
  const { dados, dono, donoDe } = useCloset();
  const [aberto, setAberto] = useState<{ look?: Look; semente?: Semente } | null>(null);
  const juntar = useRef<((s: Semente) => boolean) | null>(null); // entrega ao look que está aberto; falso = ele pode dar lugar ao novo
  const [uso, setUso] = useState('');
  const mapa = useMemo(() => new Map(dados.pecas.map((p) => [p.id, p])), [dados.pecas]);
  useEffect(() => {
    if (!semente) return;
    if (!juntar.current?.(semente)) setAberto({ semente });
    onUsada();
  }, [semente, onUsada]);
  if (aberto) return <Montador key={aberto.semente && 'ideia' in aberto.semente ? aberto.semente.ideia.pecas.join() : 'look'} look={aberto.look} semente={aberto.semente} usoInicial={uso} juntar={juntar} onFechar={() => setAberto(null)} />;
  const vis = dados.looks.filter((l) => (!dono || donoDe(l) === dono) && (!uso || l.uso === uso));
  const montar = <Acao icone="mais" className="cheio" onClick={() => setAberto({})}>Montar look</Acao>;
  return (
    <>
      <div className="barra"><h2>Looks</h2><Chips nome="Uso" opcoes={USOS} valor={uso} onMudar={setUso} vazio="Todos" />{vis.length > 0 && montar}</div>
      {!vis.length ? <Vazio titulo={uso ? `Nenhum look em ${uso} ainda` : 'Nenhum look ainda'} texto="Arraste as peças do varão para o quadro ou peça uma sugestão.">{montar}</Vazio> : (
        <div className="grade looks">{vis.map((l) => (
          <button type="button" key={l.id} className="peca cartao" onClick={() => setAberto({ look: l })}>
            {l.foto ? <span className="quadro previa"><img className="vestido" src={urlFoto(l, l.foto)} alt={l.nome} loading="lazy" /></span> : <Composicao itens={itensDe(l, mapa)} mapa={mapa} />}
            <span className="nome"><b>{l.nome}</b><small>{l.uso && `${l.uso}, `}{l.pecas.length} {l.pecas.length === 1 ? 'peça' : 'peças'}</small></span>
          </button>
        ))}</div>
      )}
    </>
  );
}

function Montador({ look, semente, usoInicial, juntar, onFechar }: { look?: Look; semente?: Semente; usoInicial: string; juntar: RefObject<((s: Semente) => boolean) | null>; onFechar: () => void }) {
  const { dados, mudar, dono: ativo, donoDe, avisar, verAvatares } = useCloset();
  const mapa = useMemo(() => new Map(dados.pecas.map((p) => [p.id, p])), [dados.pecas]);
  const ideia = semente && 'ideia' in semente ? semente : null, peca = semente && 'p' in semente ? semente : null;
  const [dono, setDono] = useState(look ? donoDe(look) : ideia ? ideia.dono : peca ? donoDe(peca.p) : ativo || dados.pessoas[0]?.nome || '');
  const [uso, setUso] = useState(look?.uso || ideia?.ideia.uso || (peca ? peca.uso || usosDe(peca.p)[0] : usoInicial) || 'Casual');
  const [nome, setNome] = useState(look?.nome ?? ideia?.ideia.nome ?? '');
  const [itens, setItens] = useState<NoQuadro[]>(() => (look ? itensDe(look, mapa) : arrumar(ideia ? ideia.ideia.pecas.flatMap((id) => mapa.get(id) ?? []) : peca ? [peca.p] : [])));
  const [ativoId, setAtivoId] = useState('');
  const [parte, setParte] = useState(''); // vão aberto no varão
  const [busca, setBusca] = useState('');
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoVelha, setFotoVelha] = useState(false); // as peças mudaram depois da foto salva
  const [vestindo, setVestindo] = useState(false);
  const [verAvatar, setVerAvatar] = useState(false);
  const [sugerir, setSugerir] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [arraste, setArraste] = useState<Peca | null>(null);
  const fantasma = useRef<HTMLImageElement>(null);
  const quadro = useRef<HTMLDivElement>(null);
  const pega = useRef<{ x0: number; y0: number; dx: number; dy: number; moveu: boolean } | null>(null);
  const arrastou = useRef(false);
  const versao = useRef(0);
  const estado = JSON.stringify([itens, nome, uso, dono]), comeco = useRef(estado);
  const mudou = !!foto || vestindo || (estado !== comeco.current && (!!look || itens.length > 0 || !!nome.trim()));
  const [sair, pergunta] = useSaida(mudou, onFechar, 'Este look ainda não foi salvo.');
  useTela(() => { if (!salvando) sair(); });

  const noLook = new Set(itens.map((i) => i.id));
  const pecas = itens.map((i) => mapa.get(i.id)!).filter(Boolean);
  const fora = pecas.filter((p) => !usosDe(p).includes(uso));
  const lavando = pecas.filter((p) => p.status.includes('Na lavanderia'));
  const vaos = useMemo(() => vaosPorTipo(dados.pecas.filter((p) => donoDe(p) === dono && disponivel(p) && usosDe(p).includes(uso))), [dados.pecas, donoDe, dono, uso]);
  const vao = vaos.find((v) => v.titulo === parte) ?? vaos[0];
  const vis = useMemo(() => (busca.trim() ? vaos.flatMap((v) => v.pecas).filter((p) => acha(p, busca)) : vao?.pecas ?? []), [vaos, vao, busca]);
  const pessoa = dados.pessoas.find((p) => p.nome === dono);
  const vestiveis = pecas.filter((p) => !SEM_PROVADOR.test(`${p.categoria} ${p.subtipos.join(' ')}`));

  const trocou = () => { versao.current++; setFoto(null); setFotoVelha(true); setVerAvatar(false); };
  const por = (p: Peca, em?: { x: number; y: number }) => {
    if (noLook.has(p.id) || itens.length >= 20) return;
    const base = lugarDe(p, pecas.filter((q) => q.grupo === p.grupo).length);
    setItens([...itens, em ? { ...base, x: entre(em.x - base.l / 2, 0, 100 - base.l), y: entre(em.y - base.l / 2, 0, 88) } : base]);
    setAtivoId(p.id); trocou();
  };
  useEffect(() => {
    juntar.current = (s) => {
      if ('ideia' in s) { if (mudou || salvando) avisar('Há um look aberto sem salvar. Salve ou feche este e abra de novo a sugestão, que continua na conversa.'); return mudou || salvando; }
      const { p } = s;
      if (donoDe(p) === dono) { setVerAvatar(false); por(p); } else avisar(`Este look é de ${dono}. Para usar a peça de ${donoDe(p)}, salve ou feche o look e comece outro.`);
      return true;
    };
    return () => { juntar.current = null; };
  });
  const tirar = (id: string) => { setItens((l) => l.filter((i) => i.id !== id)); setAtivoId(''); trocou(); };
  const tamanho = (id: string, k: number) => setItens((l) => l.map((i) => (i.id === id ? { ...i, l: entre(i.l * k, 8, 80) } : i)));
  const noQuadro = (e: { clientX: number; clientY: number }) => {
    const r = quadro.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const dentro = (q: { x: number; y: number }, folga = 0) => q.x > -folga && q.x < 100 + folga && q.y > -folga && q.y < 100 + folga;

  // Do varão para o quadro. Na direção em que o varão corre, o dedo rola as peças; na outra, leva a peça.
  const doVarao = {
    onPointerDown: (e: PE<HTMLElement>) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.peca');
      arrastou.current = false;
      if (!b) return;
      pega.current = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moveu: false }; b.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PE<HTMLElement>) => {
      const g = pega.current, p = mapa.get((e.target as HTMLButtonElement).value);
      if (!g || !p || (!g.moveu && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 8)) return;
      if (!g.moveu) { g.moveu = true; arrastou.current = true; setArraste(p); }
      g.dx = e.clientX; g.dy = e.clientY;
      if (fantasma.current) fantasma.current.style.translate = `${e.clientX}px ${e.clientY}px`;
    },
    onPointerUp: (e: PE<HTMLElement>) => {
      const p = mapa.get((e.target as HTMLButtonElement).value);
      if (pega.current?.moveu && p) { const q = noQuadro(e); if (dentro(q)) por(p, q); }
      pega.current = null; setArraste(null);
    },
    onPointerCancel: () => { pega.current = null; setArraste(null); },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const p = mapa.get((e.target as HTMLElement).closest<HTMLButtonElement>('.peca')?.value ?? '');
      if (arrastou.current) { arrastou.current = false; return; }
      if (p) { if (noLook.has(p.id)) tirar(p.id); else por(p); }
    },
  };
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
        id: look?.id, nome: nome.trim() || lookDe(uso), dono, uso, pecas: itens.map((i) => i.id),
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
  const imgAvatar = uFoto || (!fotoVelha && look?.foto ? urlFoto(look, look.foto, '') : '');
  const at = itens.find((i) => i.id === ativoId), atPeca = at && mapa.get(at.id);
  const chaveLook = itens.map((i) => i.id).join();
  const varao = useMemo(() => vis.length > 0 && <Partes pecas={vis} todas cartao={(p) => <Guardada key={p.id} p={p} value={p.id} aria-pressed={chaveLook.includes(p.id)} selo={chaveLook.includes(p.id) ? 'No look' : undefined} />} />, [vis, chaveLook]);
  return (
    <div className="montador">
      <div className="barra">
        <Acao icone="voltar" className="leve" disabled={salvando} onClick={sair}>Voltar</Acao>
        <input id="look-nome" aria-label="Nome do look" value={nome} placeholder={lookDe(uso)} onChange={(e) => setNome(e.target.value)} />
        {look && !mudou ? <Usei pecas={pecas} feito="Usado hoje" className="cheio" />
          : <button type="button" className="cheio" disabled={salvando || vestindo || !itens.length || fora.length > 0} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar look'}</button>}
      </div>
      <div className="barra">
        {dados.pessoas.length > 1 && <select id="look-dono" aria-label="Para quem" value={dono} onChange={(e) => { setDono(e.target.value); setItens([]); trocou(); }}>{dados.pessoas.map((p) => <option key={p.id}>{p.nome}</option>)}</select>}
        <Chips nome="Uso do look" opcoes={USOS} valor={uso} onMudar={(u) => { setUso(u); setParte(''); }} />
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {fora.length > 0 && <p className="erro" role="alert">{fora.map((p) => p.nome).join(', ')} {fora.length === 1 ? 'não serve' : 'não servem'} para o uso {uso}. Tire do quadro para salvar.</p>}
      {lavando.length > 0 && <p className="nota">Na lavanderia agora: {lavando.map((p) => p.nome).join(', ')}.</p>}
      <div className="palco">
        <div className="coluna">
          {verAvatar ? (
            <div className="quadro" aria-busy={vestindo}>{imgAvatar && !vestindo ? <img className="vestido" src={imgAvatar} alt={`Look no avatar de ${dono}`} /> : <p>Vestindo o avatar… leva até um minuto.</p>}</div>
          ) : (
            <div className="quadro" ref={quadro} onPointerDown={(e) => e.target === e.currentTarget && setAtivoId('')}>
              {!itens.length && <p>Arraste as peças do varão para cá, ou toque nelas.</p>}
              {itens.map((i) => { const p = mapa.get(i.id); return p && (
                <button type="button" key={i.id} className="solta" aria-label={`${p.nome}. Use as setas para mover`} aria-pressed={ativoId === i.id} style={{ left: `${i.x}%`, top: `${i.y}%`, width: `${i.l}%` }} {...noBoard(i)}><Foto src={fotoDe(p)} alt="" /></button>
              ); })}
            </div>
          )}
          <div className="ferramentas">
            {at && atPeca && !verAvatar ? <><Nome p={atPeca} /><button type="button" aria-label="Diminuir" onClick={() => tamanho(at.id, 0.87)}><Icone nome="menos" /></button><button type="button" aria-label="Aumentar" onClick={() => tamanho(at.id, 1.15)}><Icone nome="mais" /></button><button type="button" onClick={() => tirar(at.id)}>Tirar</button></> : <>
              {!verAvatar && <Acao icone="brilho" onClick={() => setSugerir(true)}>Pedir sugestão</Acao>}
              {(imgAvatar || verAvatar) && <button type="button" onClick={() => setVerAvatar(!verAvatar)}>{verAvatar ? 'Ver quadro' : 'Ver avatar'}</button>}
              {pessoa?.avatar
                ? <Acao icone="pessoa" disabled={vestindo || !vestiveis.length} onClick={vestir}>{vestindo ? 'Vestindo…' : imgAvatar ? 'Vestir de novo' : 'Ver no avatar'}</Acao>
                : <Acao icone="pessoa" onClick={verAvatares}>Criar avatar</Acao>}
            </>}
          </div>
        </div>
        <div className="arara">
          <div className="procura">
            <label className="busca"><Icone nome="busca" /><input id="look-busca" type="search" placeholder="Buscar no armário" aria-label="Buscar no armário" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
            {!busca.trim() && <Chips nome="O que mostrar" opcoes={vaos.map((v) => v.titulo)} valor={vao?.titulo ?? ''} onMudar={setParte} />}
          </div>
          <div className="varal" {...doVarao}>{varao || <p className="nada">{busca.trim() ? 'Nenhuma peça encontrada.' : `Nenhuma peça disponível para o uso ${uso}.`}</p>}</div>
        </div>
      </div>
      {look && <div><Confirmar certeza="Apagar mesmo?" disabled={salvando} onSim={apagar}>Apagar look</Confirmar></div>}
      {arraste && <img ref={fantasma} className="voando" src={fotoDe(arraste)} alt="" style={{ translate: `${pega.current?.dx ?? 0}px ${pega.current?.dy ?? 0}px` }} />}
      {sugerir && <Sugestoes dono={dono} uso={uso} fixas={pecas.filter((p) => !fora.includes(p))} mapa={mapa} onFechar={() => setSugerir(false)}
        onUsar={(i) => { setItens(arrumar(i.pecas.map((id) => mapa.get(id)!).filter(Boolean))); setNome(i.nome); trocou(); setSugerir(false); }} />}
      {pergunta}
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
    <Folha titulo="Sugestões de look" sub={uso} forma="larga" onFechar={onFechar}>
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
      {ideias.map((i) => { const ps = i.pecas.map((id) => mapa.get(id)).filter((p): p is Peca => !!p); return (
        <article className="ideia" key={i.pecas.join()}>
          <Composicao itens={arrumar(ps)} mapa={mapa} />
          <div>
            <h3>{i.nome}</h3><p>{i.motivo}</p>
            <ul>{ps.map((p) => <li key={p.id}><Nome p={p} /></li>)}</ul>
            <button type="button" className="cheio" onClick={() => onUsar(i)}>Usar este look</button>
          </div>
        </article>
      ); })}
    </Folha>
  );
}
