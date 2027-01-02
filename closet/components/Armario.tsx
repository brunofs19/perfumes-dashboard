'use client';
import { memo, useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { alturaDoVao, jeitoDe, quantos, type Vao } from '@/lib/armario';
import type { Peca } from '@/lib/tipos';
import { Foto, fotoDe } from './ui';
import { Icone } from './icones';

type Medidas = CSSProperties & Record<`--${string}`, string | number>;
/** Cada peça pende um pouquinho diferente, sempre do mesmo jeito. */
const inclina = (id: string) => ((parseInt(id.replace(/-/g, '').slice(-5), 16) || 0) % 15 - 7) / 9;

/** Sinal posto em cima da peça que está fora, na lavanderia. */
export const Lavando = ({ p }: { p: Peca }) => p.status.includes('Na lavanderia') && <b className="selo lava" role="img" aria-label="Na lavanderia"><Icone nome="lavanderia" /></b>;

/** Uma peça no lugar dela: no cabide, na presilha, na prateleira ou no nicho da gaveta. */
export const Guardada = memo(function Guardada({ p, selo, className = '', ...resto }: { p: Peca; selo?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const j = jeitoDe(p), marca = p.marca || p.categoria || p.nome;
  const [pronta, setPronta] = useState(false);
  const nome = [p.nome, !p.nome.includes(marca) && marca, p.tamanho && `tamanho ${p.tamanho}`, p.status.includes('Na lavanderia') && 'na lavanderia', selo].filter(Boolean).join(', ');
  return (
    <button type="button" aria-label={nome} title={p.nome} {...resto} className={`peca ${j.onde} ${j.lugar} ${pronta ? 'pronta' : ''} ${className}`}
      style={{ '--vaga': j.vaga, '--topo': j.topo, '--escala': j.escala, '--gira': `${inclina(p.id)}deg` } as Medidas}>
      <span className="corpo">{p.foto || p.original ? <Foto src={fotoDe(p, j.lugar)} alt="" onLoad={() => setPronta(true)} /> : <i>{p.categoria || 'Sem foto'}</i>}</span>
      <Lavando p={p} />
      {selo && <b className="selo">{selo}</b>}
      <span className="etiqueta"><b>{marca}</b>{p.tamanho && <i>{p.tamanho}</i>}</span>
    </button>
  );
});

const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Um varão ou uma prateleira. Ao correr as peças, elas balançam no cabide. */
function Trilho({ pecas, todas, cartao, aoMontar }: { pecas: Peca[]; todas: boolean; cartao: (p: Peca) => ReactNode; aoMontar?: (el: HTMLDivElement | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const js = pecas.map(jeitoDe), onde = js[0].onde === 'apoio' ? 'prateleira' : 'varao';
  useEffect(() => {
    const el = ref.current!;
    aoMontar?.(el);
    if (onde !== 'varao' || parado()) return;
    let x = el.scrollLeft, t: ReturnType<typeof setTimeout>;
    const correr = () => {
      const d = el.scrollLeft - x; x = el.scrollLeft;
      el.style.setProperty('--balanco', `${Math.max(-2.4, Math.min(2.4, d * 0.09))}deg`);
      clearTimeout(t); t = setTimeout(() => el.style.setProperty('--balanco', '0deg'), 70);
    };
    el.addEventListener('scroll', correr, { passive: true });
    return () => { clearTimeout(t); el.removeEventListener('scroll', correr); };
  }, [onde, aoMontar]);
  return (
    <div ref={ref} className={`trilho ${onde} ${todas ? 'todas' : ''}`} style={{ '--alto': onde === 'varao' ? alturaDoVao(js) : 40 } as Medidas} data-alto={onde === 'varao' ? alturaDoVao(js) : undefined}>
      {pecas.map(cartao)}
    </div>
  );
}
const PARTES = [['cabide', 'pinca'], ['apoio'], ['nicho'], ['nicho-largo']];
/** As peças de um vão, cada uma no seu lugar: varão, prateleira e gaveta aberta. */
export function Partes({ pecas, todas = false, cartao, aoMontar }: { pecas: Peca[]; todas?: boolean; cartao: (p: Peca) => ReactNode; aoMontar?: (el: HTMLDivElement | null) => void }) {
  const partes = PARTES.map((l) => pecas.filter((p) => { const j = jeitoDe(p); return l.includes(j.onde === 'gaveta' ? j.lugar : j.onde); }));
  return <>{partes.map((ps, i) => !ps.length ? null : i < 2
    ? <Trilho key={i} pecas={ps} todas={todas} cartao={cartao} aoMontar={aoMontar} />
    : <div key={i} className={`bandeja ${PARTES[i][0]}`}>{ps.map(cartao)}</div>)}</>;
}

/** O título de um vão é também o atalho para os outros: um toque abre a lista de tudo o que há no armário. */
function Titulo({ id, vao, vaos, ir }: { id: string; vao: Vao; vaos: Vao[]; ir: (chave: string) => void }) {
  const atalho = vaos.length > 3;
  return (
    <div className="ir">
      <h2 id={id}>{vao.titulo} <small>{vao.pecas.length}</small>{atalho && <Icone nome="abaixo" />}</h2>
      {atalho && <select aria-label="Ir para outra parte do armário" value={vao.chave} onChange={(e) => ir(e.target.value)}>{vaos.map((v) => <option key={v.chave} value={v.chave}>{v.titulo} ({quantos(v)})</option>)}</select>}
    </div>
  );
}

function Modulo({ vao, vaos, ir, cartao, largura }: { vao: Vao; vaos: Vao[]; ir: (chave: string) => void; cartao: (p: Peca) => ReactNode; largura: number }) {
  const id = useId(), [todas, setTodas] = useState(false), trilho = useRef<HTMLDivElement | null>(null), secao = useRef<HTMLElement>(null);
  const guardar = useMemo(() => (el: HTMLDivElement | null) => { trilho.current ??= el; }, []);
  const ocupa = Math.max(...PARTES.slice(0, 2).map((l) => vao.pecas.map(jeitoDe).filter((j) => l.includes(j.onde)).reduce((s, j) => s + j.vaga, 16)));
  const sobra = largura > 0 && ocupa > largura;
  const correr = (k: number) => trilho.current?.scrollBy({ left: k * 0.8 * trilho.current.clientWidth, behavior: parado() ? 'auto' : 'smooth' });
  const alternar = () => {
    setTodas(!todas);
    if (todas) requestAnimationFrame(() => secao.current?.scrollIntoView({ block: 'nearest' })); // o vão encolheu: volta para o começo dele
  };
  return (
    <section ref={secao} className="vao" data-vao={vao.chave} aria-labelledby={id} style={{ '--ocupa': ocupa } as Medidas}>
      <header className="tabua">
        <Titulo id={id} vao={vao} vaos={vaos} ir={ir} />
        {sobra && !todas && <span className="setas"><button type="button" aria-label={`Voltar em ${vao.titulo}`} onClick={() => correr(-1)}><Icone nome="voltar" /></button><button type="button" aria-label={`Avançar em ${vao.titulo}`} onClick={() => correr(1)}><Icone nome="avancar" /></button></span>}
        {(sobra || todas) && <button type="button" aria-expanded={todas} aria-describedby={id} onClick={alternar}>{todas ? 'Recolher' : 'Ver todas'}</button>}
      </header>
      <Partes pecas={vao.pecas} todas={todas} cartao={cartao} aoMontar={guardar} />
    </section>
  );
}

function Gaveta({ vao, cartao, colecao, aberta: forcar }: { vao: Vao; cartao: (p: Peca) => ReactNode; colecao: (v: Vao) => ReactNode; aberta: boolean }) {
  const id = useId(), [clicada, setClicada] = useState<boolean | null>(null), aberta = clicada ?? forcar;
  useEffect(() => setClicada(null), [forcar]);
  return (
    <section className="gaveta" data-vao={vao.chave}>
      <h2><button type="button" aria-expanded={aberta} aria-controls={id} onClick={() => setClicada(!aberta)}><span>{vao.titulo} <small>{quantos(vao)}</small></span></button></h2>
      <div id={id} className="aberta" hidden={!aberta}>{aberta && <>{quantos(vao) > vao.pecas.length && <div className="bandeja nicho">{colecao(vao)}</div>}<Partes pecas={vao.pecas} cartao={cartao} /></>}</div>
    </section>
  );
}

/** O móvel inteiro. `abrirGavetas`: numa busca, as gavetas com resultado já aparecem abertas. */
export default function Armario({ vaos, cartao, colecao, abrirGavetas }: { vaos: Vao[]; cartao: (p: Peca) => ReactNode; colecao: (v: Vao) => ReactNode; abrirGavetas: boolean }) {
  const ref = useRef<HTMLDivElement>(null), [largura, setLargura] = useState(0);
  useEffect(() => { // largura do móvel em centímetros, para saber em que vão as peças não cabem
    const el = ref.current!, medir = () => { const u = el.querySelector<HTMLElement>('.regua')!.offsetWidth / 100; if (u) setLargura(el.clientWidth / u); }; // zero: a aba está escondida
    const o = new ResizeObserver(medir); o.observe(el); return () => o.disconnect();
  }, []);
  const gavetas = vaos.filter((v) => v.gaveta);
  const ir = (chave: string) => {
    const alvo = [...ref.current!.querySelectorAll<HTMLElement>('[data-vao]')].find((x) => x.dataset.vao === chave)!, titulo = alvo.querySelector<HTMLElement>('h2 button');
    if (titulo?.getAttribute('aria-expanded') === 'false') titulo.click(); // gaveta fechada
    const chegar = () => (titulo ?? alvo).scrollIntoView();
    chegar(); requestAnimationFrame(() => requestAnimationFrame(chegar)); // os vãos do caminho só têm a altura certa depois de desenhados
    (titulo ?? alvo.querySelector('select'))?.focus({ preventScroll: true });
  };
  return (
    <div className="armario" ref={ref}>
      <span className="regua" aria-hidden="true" />
      <div className="vaos">{vaos.filter((v) => !v.gaveta).map((v) => <Modulo key={v.chave} vao={v} vaos={vaos} ir={ir} cartao={cartao} largura={largura} />)}</div>
      {gavetas.length > 0 && <div className="gaveteiro" style={{ '--n': gavetas.length } as Medidas}>{gavetas.map((v) => <Gaveta key={v.chave} vao={v} cartao={cartao} colecao={colecao} aberta={abrirGavetas} />)}</div>}
    </div>
  );
}
