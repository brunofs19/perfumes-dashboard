'use client';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { curto } from '@/lib/armario';
import type { Lugar } from '@/lib/recorte';
import type { Dados, Links, LookSugerido, Peca } from '@/lib/tipos';
import { Icone, type NomeIcone } from './icones';
import { useVoltar } from './voltar';

export type Ctx = {
  dados: Dados;
  mudar: (f: (d: Dados) => Dados) => void;
  dono: string; // nome da pessoa ativa, ou '' para todos
  donoDe: (x: { dono: string }) => string;
  avisar: (t: string) => void;
  recarregar: () => void;
  registrar: () => void; // abre o registro de peça em qualquer tela
  montarCom: (p: Peca, uso: string) => void; // vai para Looks já com esta peça no quadro
  montarIdeia: (l: LookSugerido, dono: string) => void; // vai para Looks com o look do stylist no quadro
  verAvatares: () => void;
};
export const Contexto = createContext<Ctx>(null!);
export const useCloset = () => useContext(Contexto);

type Pedido = { method?: string; json?: unknown; form?: FormData };
async function chamar(url: string, opts: Pedido): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: opts.method ?? (opts.json || opts.form ? 'POST' : 'GET'),
      body: opts.form ?? (opts.json ? JSON.stringify(opts.json) : undefined), cache: 'no-store',
    });
  } catch { throw new Error('Sem conexão. Tente de novo.'); }
  if (r.status === 401) { location.href = '/entrar'; throw new Error('Entre de novo.'); }
  if (!r.ok) {
    const j = await r.json().catch(() => null);
    throw new Error(j?.erro ?? (r.status === 413 ? 'As fotos ficaram grandes demais. Envie menos de uma vez.' : 'O servidor não respondeu. Tente de novo.'));
  }
  return r;
}
export async function api<T = any>(url: string, opts: Pedido = {}): Promise<T> {
  const r = await chamar(url, opts);
  return (r.headers.get('content-type')?.startsWith('image/') ? r.blob() : r.json()) as Promise<T>;
}
/** Resposta que chega aos poucos, uma linha de JSON por passo. Sair do laço encerra o pedido. */
export async function* passos<T>(url: string, form: FormData): AsyncGenerator<T> {
  const leitor = (await chamar(url, { form })).body!.getReader(), dec = new TextDecoder();
  let resto = '';
  try {
    for (;;) {
      const { done, value } = await leitor.read().catch(() => { throw new Error('A conexão caiu no meio do caminho. Tente de novo.'); });
      if (done) return;
      const linhas = (resto + dec.decode(value, { stream: true })).split('\n');
      resto = linhas.pop()!;
      for (const l of linhas) if (l) yield JSON.parse(l) as T;
    }
  } finally { leitor.cancel().catch(() => {}); }
}
export const msg = (e: unknown) => (e instanceof Error ? e.message : 'Algo deu errado.');

/** Como a foto vem do servidor: `recorte` é a peça sem fundo; os lugares do armário já trazem sombra e luz; vazio é a foto grande. */
export type Forma = 'mini' | 'recorte' | 'cheia' | '' | Lugar;
/** Muda quando o recorte muda: o aparelho guarda as fotos e continuaria mostrando o recorte antigo. */
const CORTE = 2;
export const urlFoto = (x: { id: string; links: Links }, versao: string | null, t: Forma = 'mini', qual: keyof Links = 'foto') =>
  versao ? `/api/foto/${x.id}?v=${versao}&q=${qual}${t && `&t=${t}`}${t && t !== 'mini' && t !== 'cheia' ? `&c=${CORTE}` : ''}${x.links[qual] ? `&u=${encodeURIComponent(x.links[qual])}` : ''}` : '';
export const fotoDe = (p: Peca, t: Forma = 'recorte') => urlFoto(p, p.foto ?? p.original, t, p.foto ? 'foto' : 'original');

/** Foto que tenta de novo se a rede falhar e avisa quando não dá. */
export function Foto({ src, alt, aviso = true, ...resto }: { src: string; alt: string; aviso?: boolean; style?: CSSProperties; onLoad?: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => setN(0), [src]);
  if (n >= 3) return aviso ? <i>A foto não carregou</i> : null;
  return <img key={n} src={n ? `${src}&n=${n}` : src} alt={alt} loading="lazy" decoding="async" draggable={false} {...resto} onError={() => setTimeout(() => setN((x) => x + 1), 1500 * (n + 1))} />;
}

/** Reduz a foto no aparelho antes de enviar: sobe mais rápido e cabe no limite do servidor. Se passar de `max` bytes, diminui mais. */
export async function prepararFoto(f: Blob, lado = 2048, q = 0.86, max = Infinity): Promise<Blob> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    for (let k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)); ; k *= 0.85) {
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('Não consegui ler esta foto.'))), 'image/jpeg', q));
      if (b.size <= max) return b;
    }
  } catch { throw new Error('Não consegui abrir esta foto. Use JPG ou PNG.'); } finally { URL.revokeObjectURL(url); }
}

export function useUrl(b: Blob | null) {
  const [u, setU] = useState('');
  useEffect(() => {
    if (!b) { setU(''); return; }
    const x = URL.createObjectURL(b); setU(x);
    return () => URL.revokeObjectURL(x);
  }, [b]);
  return u;
}

export function BotaoFoto({ id, children, onFotos, varias, className = '', disabled }: {
  id: string; children: ReactNode; onFotos: (f: File[]) => void; varias?: boolean; className?: string; disabled?: boolean;
}) {
  return (
    <label className={`botao ${className}`} aria-disabled={disabled}>
      {children}
      <input id={id} type="file" accept="image/*" multiple={varias} disabled={disabled} className="oculto"
        onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFotos(f); }} />
    </label>
  );
}

export function Folha({ titulo, sub, onFechar, children, rodape, forma = '' }: {
  titulo: string; sub?: string; onFechar: () => void; children: ReactNode; rodape?: ReactNode; forma?: '' | 'larga' | 'baixa';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useVoltar(onFechar);
  // useLayoutEffect: fecha antes de a folha sair da página, e aí o foco do teclado volta para onde estava
  useLayoutEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`folha ${forma}`} aria-label={titulo}
      onCancel={(e) => { if (e.target === ref.current && e.cancelable) { e.preventDefault(); onFechar(); } }}
      onClose={(e) => { const d = ref.current; if (d && e.target === d && !d.open) { d.showModal(); onFechar(); } }} /* com Esc repetido, o navegador fecha sem perguntar */>
      <header><h2>{titulo}{sub && <small>{sub}</small>}</h2><button type="button" className="leve" onClick={onFechar}><Icone nome="fechar" />Fechar</button></header>
      <div className="miolo">{children}</div>
      {rodape && <footer>{rodape}</footer>}
    </dialog>
  );
}

/** Antes de jogar fora o que a pessoa fez, pergunta. Devolve como sair e a pergunta, que precisa estar na tela. */
export function useSaida(mudou: boolean, sair: () => void, perda: string): [() => void, ReactNode] {
  const [pergunta, setPergunta] = useState(false), ficar = () => setPergunta(false);
  useEffect(() => { // fechar ou recarregar a página: quem pergunta é o navegador
    if (!mudou) return;
    const segurar = (e: Event) => e.preventDefault();
    addEventListener('beforeunload', segurar); return () => removeEventListener('beforeunload', segurar);
  }, [mudou]);
  return [() => (mudou ? setPergunta(true) : sair()), pergunta && (
    <Folha titulo="Sair sem salvar?" forma="baixa" onFechar={ficar} rodape={<><button type="button" className="leve" onClick={sair}>Sair sem salvar</button><button type="button" className="cheio" onClick={ficar}>Continuar editando</button></>}><p>{perda}</p></Folha>
  )];
}

/** Primeiro toque pede confirmação; o segundo executa. */
export function Confirmar({ children, certeza, onSim, disabled }: { children: ReactNode; certeza: string; onSim: () => void; disabled?: boolean }) {
  const [p, setP] = useState(false);
  useEffect(() => { if (p) { const t = setTimeout(() => setP(false), 4000); return () => clearTimeout(t); } }, [p]);
  return <button type="button" className={p ? 'perigo' : 'leve'} disabled={disabled} onClick={() => (p ? onSim() : setP(true))}>{p ? certeza : children}</button>;
}

export function Miniatura({ p, children }: { p: Peca; children?: ReactNode }) {
  return (
    <span className="mini">
      {p.foto || p.original ? <Foto src={fotoDe(p)} alt={p.nome} /> : <i>{p.categoria || 'Sem foto'}</i>}
      {children}
    </span>
  );
}

/**
 * O app dá às peças nomes como "TOD'S · Sapatos Sociais · Bege". Na tela, a marca vai em destaque e o resto embaixo.
 * Nome escrito à mão aparece como a pessoa escreveu.
 */
export function rotulo(p: Peca) {
  const montado = !p.nome || p.nome.includes(' · ') || p.nome === 'Peça sem nome';
  const tipo = curto(p.categoria), titulo = montado ? p.marca || tipo || 'Peça sem nome' : p.nome;
  return { titulo, tipo: titulo === tipo ? '' : tipo, resto: [titulo !== p.marca && p.marca, titulo !== tipo && tipo, p.cores[0], p.tamanho && `tam. ${p.tamanho}`].filter(Boolean).join(', ') };
}
export function Nome({ p, children }: { p: Peca; children?: ReactNode }) {
  const r = rotulo(p);
  return <span className="nome"><b>{r.titulo}</b>{r.resto && <small>{r.resto}</small>}{children}</span>;
}
/** As primeiras peças de uma pasta, lado a lado, para reconhecer de relance. */
export function Tira({ pecas }: { pecas: (Peca | undefined)[] }) {
  const ps = pecas.filter((p): p is Peca => !!p && !!(p.foto || p.original)), cabem = ps.length > 5 ? 4 : 5;
  return <span className="tira" aria-hidden="true">{ps.slice(0, cabem).map((p) => <Foto key={p.id} src={fotoDe(p)} alt="" aviso={false} />)}{ps.length > cabem && <b>+{ps.length - cabem}</b>}</span>;
}
export const Vazio = ({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) =>
  <div className="vazio"><span className="solto" aria-hidden="true" /><h2>{titulo}</h2>{texto && <p>{texto}</p>}{children}</div>;
export const Acao = ({ icone, children, className = '', ...resto }: { icone: NomeIcone; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" className={className} {...resto}><Icone nome={icone} />{children}</button>;

export function Chips({ nome, opcoes, valor, onMudar, vazio }: {
  nome: string; opcoes: readonly string[]; valor: string; onMudar: (v: string) => void; vazio?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { // a opção marcada não fica escondida na ponta da fila
    const f = ref.current!, r = f.getBoundingClientRect(), b = f.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
    if (b && (b.left < r.left || b.right > r.right)) f.scrollBy({ left: b.left - r.left - (r.width - b.width) / 2 });
  }, [valor]);
  return (
    <div ref={ref} className="chips" role="group" aria-label={nome}>
      {vazio && <button type="button" aria-pressed={!valor} onClick={() => onMudar('')}>{vazio}</button>}
      {opcoes.map((o) => <button type="button" key={o} aria-pressed={valor === o} onClick={() => onMudar(o)}>{o}</button>)}
    </div>
  );
}

export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const achaEm = (partes: string[], busca: string) => { const alvo = semAcento(partes.join(' ')); return semAcento(busca).split(/\s+/).every((t) => alvo.includes(t)); };
export const acha = (p: Peca, busca: string, mais = '') => achaEm([p.nome, p.marca, p.categoria, p.grupo, p.tamanho, p.loja, mais, ...p.cores, ...p.estampa, ...p.tecido, ...p.estacoes], busca);
export const dataBR = (d: string) => (d ? d.split('-').reverse().join('/') : '');
export const hojeISO = () => new Date().toLocaleDateString('sv-SE');
export function haQuanto(d: string) {
  const dias = Math.round((+new Date(`${hojeISO()}T12:00`) - +new Date(`${d}T12:00`)) / 864e5);
  if (dias < 0) return 'data futura';
  if (dias === 0) return 'hoje';
  if (dias < 60) return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  return dias < 730 ? `há ${Math.floor(dias / 30.4)} meses` : `há ${Math.floor(dias / 365)} anos`;
}
/** Estação atual no Brasil. */
export const estacaoAgora = () => {
  const d = new Date(), n = (d.getMonth() + 1) * 100 + d.getDate();
  return n >= 1221 || n < 321 ? 'Verão' : n < 621 ? 'Outono' : n < 923 ? 'Inverno' : 'Primavera';
};

/** Escolher várias peças de uma vez (malas e lavanderia). */
export function Seletor({ titulo, pecas, marcadas, onFechar, onPronto }: {
  titulo: string; pecas: Peca[]; marcadas: string[]; onFechar: () => void; onPronto: (ids: string[]) => void;
}) {
  const [sel, setSel] = useState(new Set(marcadas));
  const [busca, setBusca] = useState('');
  const [grupo, setGrupo] = useState('');
  const grupos = [...new Set(pecas.map((p) => p.grupo).filter(Boolean))];
  const vis = pecas.filter((p) => (!grupo || p.grupo === grupo) && acha(p, busca));
  const [fechar, pergunta] = useSaida(sel.size !== marcadas.length || marcadas.some((id) => !sel.has(id)), onFechar, 'A sua escolha de peças ainda não foi confirmada.');
  return (
    <Folha titulo={titulo} forma="larga" onFechar={fechar} rodape={<button type="button" className="cheio" onClick={() => onPronto([...sel])}>Confirmar {sel.size} {sel.size === 1 ? 'peça' : 'peças'}</button>}>
      <input id="seletor-busca" type="search" placeholder="Buscar peça" aria-label="Buscar peça" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <Chips nome="Grupo" opcoes={grupos} valor={grupo} onMudar={setGrupo} vazio="Tudo" />
      <div className="grade pequena">
        {vis.map((p) => (
          <button type="button" key={p.id} className="peca" aria-pressed={sel.has(p.id)} onClick={() => setSel((s) => { const n = new Set(s); if (!n.delete(p.id)) n.add(p.id); return n; })}>
            <Miniatura p={p}>{sel.has(p.id) && <b className="selo">Escolhida</b>}</Miniatura><Nome p={p} />
          </button>
        ))}
      </div>
      {!vis.length && <p className="nada">Nenhuma peça com esse filtro.</p>}
      {pergunta}
    </Folha>
  );
}
