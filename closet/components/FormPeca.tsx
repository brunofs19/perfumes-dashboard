'use client';
import { useEffect, useRef, useState } from 'react';
import type { CamposPeca, Leitura, Opcoes, Passo, Peca } from '@/lib/tipos';
import { USOS, impermeabiliza, usosDe } from '@/lib/uso';
import { BotaoFoto, Confirmar, Folha, api, dataBR, haQuanto, hojeISO, msg, passos, prepararFoto, urlFoto, useCloset, useUrl } from './ui';

const VAZIA: CamposPeca = {
  nome: '', dono: '', grupo: '', categoria: '', marca: '', tamanho: '', cores: [], tecido: [], estampa: [], estacoes: [], ocasioes: [], estilos: [],
  uso: [], manga: '', caimento: '', loja: '', preco: null, dataCompra: '', codigo: '', impermeabilizado: '', notas: '',
};
const CHAVES = Object.keys(VAZIA) as (keyof CamposPeca)[];
const SEM_NOME = 'Peça sem nome';
/** A foto da peça vai maior que as outras: é dela que a IA copia etiqueta, logo e costura. */
const fotoDaPeca = (f: Blob) => prepararFoto(f, 3072, 0.86, 2.2e6);
const vazio = (v: unknown) => v == null || v === '' || v === SEM_NOME || (Array.isArray(v) && !v.length);
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const numero = (t: string) => {
  const s = t.replace(/[^\d.,]/g, '');
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
  return s && isFinite(n) ? n : null;
};

function Varias({ id, rotulo, opcoes, valor, onMudar }: { id: string; rotulo: React.ReactNode; opcoes: readonly string[]; valor: string[]; onMudar: (v: string[]) => void }) {
  return (
    <div className="campo inteiro">
      <label htmlFor={id}>{rotulo}</label>
      <div className="chips quebra">
        {valor.map((v) => <button type="button" key={v} aria-pressed="true" aria-label={`Tirar ${v}`} onClick={() => onMudar(valor.filter((x) => x !== v))}>{v} ×</button>)}
        <select id={id} value="" onChange={(e) => e.target.value && onMudar([...valor, e.target.value])}>
          <option value="">Adicionar…</option>{opcoes.filter((o) => !valor.includes(o)).map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
    </div>
  );
}

export default function FormPeca({ peca, onFechar }: { peca: Peca | null; onFechar: () => void }) {
  const { dados, mudar, dono, donoDe, avisar } = useCloset();
  const inicial = useRef<CamposPeca>(peca
    ? { ...(Object.fromEntries(CHAVES.map((k) => [k, peca[k]])) as CamposPeca), dono: donoDe(peca), uso: usosDe(peca) }
    : { ...VAZIA, dono: dono || dados.pessoas[0]?.nome || '' });
  const [c, setC] = useState(inicial.current);
  const [precoTxt, setPrecoTxt] = useState(peca?.preco != null ? String(peca.preco).replace('.', ',') : '');
  const tocados = useRef(new Set<string>());
  const [estimados, setEstimados] = useState<string[]>([]);
  const [original, setOriginal] = useState<Blob | null>(null);
  const [tratada, setTratada] = useState<Blob | null>(null);
  const [extras, setExtras] = useState<Blob[]>([]);
  const [verOriginal, setVerOriginal] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [etapa, setEtapa] = useState(''); // o que o tratamento da foto está fazendo; vazio = parado
  const [nota, setNota] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [erroFoto, setErroFoto] = useState('');
  const vez = useRef(0), vezLeitura = useRef(0);
  useEffect(() => () => { vez.current = -1; vezLeitura.current = -1; }, []);

  const por = <K extends keyof CamposPeca>(k: K, v: CamposPeca[K]) => {
    tocados.current.add(k);
    setEstimados((e) => e.filter((x) => x !== k));
    setC((a) => ({ ...a, [k]: v }));
  };

  async function ler(foto: Blob, outras: Blob[]) {
    const n = ++vezLeitura.current;
    setLendo(true); setErro('');
    try {
      const form = new FormData();
      form.append('foto', foto, 'peca.jpg'); outras.forEach((b) => form.append('extra', b, 'extra.jpg'));
      const r = await api<Leitura>('/api/analisar', { form });
      if (n !== vezLeitura.current) return;
      // Não mexe no que a pessoa preencheu agora nem no que já estava salvo no Notion.
      const novo = Object.fromEntries(Object.entries(r.campos).filter(([k, v]) => !vazio(v) && !tocados.current.has(k) && (!peca || vazio(peca[k as keyof CamposPeca]))));
      setC((a) => ({ ...a, ...novo }));
      if (typeof novo.preco === 'number') setPrecoTxt(String(novo.preco).replace('.', ','));
      setEstimados(r.estimados.filter((k) => k in novo));
    } catch (e) { if (n === vezLeitura.current) setErro(`${msg(e)} Para repetir, toque em "Preencher campos". Se preferir, preencha à mão.`); }
    if (n === vezLeitura.current) setLendo(false);
  }
  async function tratar(foto: Blob) {
    const n = ++vez.current;
    setEtapa('Enviando a foto…'); setErroFoto(''); setNota(''); setTratada(null); setVerOriginal(false);
    const tela = await navigator.wakeLock?.request('screen').catch(() => null); // se a tela apagar, o pedido cai
    let tem = false, fim = false;
    try {
      const form = new FormData(); form.append('foto', foto, 'peca.jpg'); form.append('marca', c.marca);
      for await (const p of passos<Passo>('/api/tratar', form)) {
        if (n !== vez.current) return;
        if (p.erro) throw new Error(p.erro);
        if (p.etapa) setEtapa(p.etapa);
        if (p.nota) setNota(p.nota);
        if (p.foto) { tem = true; setTratada(new Blob([Uint8Array.from(atob(p.foto), (x) => x.charCodeAt(0))], { type: 'image/webp' })); }
        if (p.fim) fim = true;
      }
      if (!fim) throw new Error('O tratamento parou no meio. Tente de novo.');
    } catch (e) {
      if (n === vez.current) setErroFoto(`${msg(e)} ${tem ? 'A foto tratada ficou sem a conferência final.' : 'A foto original será usada.'}`);
    } finally { tela?.release().catch(() => {}); }
    if (n === vez.current) setEtapa('');
  }
  /** A foto em que a IA trabalha: a que acabou de entrar ou a que está guardada no Notion. */
  const fotoBase = async () => original
    ?? (peca && fotoDaPeca(await api<Blob>(`${urlFoto(peca, peca.original ?? peca.foto, false, peca.original ? 'original' : 'foto')}&t=cheia`)));
  async function novaFoto([f]: File[]) {
    setErro('');
    try {
      const b = await fotoDaPeca(f);
      setOriginal(b); tratar(b); ler(b, extras);
    } catch (e) { setErro(msg(e)); }
  }
  async function novosExtras(fs: File[]) {
    try {
      const todos = [...extras, ...(await Promise.all(fs.map((f) => prepararFoto(f, 1600, 0.82, 5e5))))].slice(0, 4);
      setExtras(todos);
      const base = await fotoBase();
      if (base) ler(base, todos);
    } catch (e) { setErro(msg(e)); }
  }
  async function preencher() {
    setErro('');
    try { const b = await fotoBase(); if (b) ler(b, extras); } catch (e) { setErro(msg(e)); }
  }
  async function tratarExistente() {
    setErroFoto('');
    try { const b = await fotoBase(); if (b) tratar(b); } catch (e) { setErroFoto(msg(e)); }
  }

  const enviarTratada = tratada && !verOriginal ? tratada : null;
  async function salvar() {
    setSalvando(true); setErro('');
    try {
      const campos = { ...c, preco: numero(precoTxt), nome: c.nome.trim() || [c.marca, c.categoria, c.cores[0]].filter(Boolean).join(' · ') || SEM_NOME };
      if (!impermeabiliza(campos)) campos.impermeabilizado = peca?.impermeabilizado ?? '';
      const form = new FormData();
      // Ao editar, só vai o que mudou.
      form.append('campos', JSON.stringify(peca ? Object.fromEntries(CHAVES.filter((k) => !igual(campos[k], inicial.current[k])).map((k) => [k, campos[k]])) : campos));
      if (original) form.append('original', original, 'original.jpg');
      if (enviarTratada) form.append('tratada', enviarTratada, 'tratada.webp');
      const r = await api<Peca>(peca ? `/api/pecas/${peca.id}` : '/api/pecas', { method: peca ? 'PATCH' : 'POST', form });
      mudar((d) => ({ ...d, pecas: peca ? d.pecas.map((x) => (x.id === r.id ? r : x)) : [r, ...d.pecas] }));
      avisar(peca ? 'Alterações salvas no Notion.' : 'Peça salva no Notion.');
      onFechar();
    } catch (e) { setErro(msg(e)); setSalvando(false); }
  }
  async function apagar() {
    setSalvando(true);
    try {
      await api(`/api/pecas/${peca!.id}`, { method: 'DELETE' });
      mudar((d) => ({ ...d, pecas: d.pecas.filter((x) => x.id !== peca!.id) }));
      avisar('Peça na lixeira do Notion. Dá para recuperar por lá.');
      onFechar();
    } catch (e) { setErro(msg(e)); setSalvando(false); }
  }

  const uOriginal = useUrl(original), uTratada = useUrl(tratada);
  const origAtual = uOriginal || (peca ? urlFoto(peca, peca.original ?? peca.foto, false, peca.original ? 'original' : 'foto') : '');
  const mostra = verOriginal ? origAtual : uTratada || uOriginal || (peca ? urlFoto(peca, peca.foto ?? peca.original, false, peca.foto ? 'foto' : 'original') : '');
  const podeComparar = !!origAtual && (!!tratada || (!original && !!peca?.original));
  const op: Opcoes = dados.opcoes;
  const R = ({ k, t }: { k: string; t: string }) => <>{t}{estimados.includes(k) && <em> estimado, confira</em>}</>;
  const texto = (k: 'nome' | 'marca' | 'tamanho' | 'loja' | 'codigo', t: string, lista?: string[]) => (
    <label className="campo" htmlFor={`p-${k}`}><span>{R({ k, t })}</span>
      <input id={`p-${k}`} value={c[k]} list={lista && `l-${k}`} autoComplete="off" onChange={(e) => por(k, e.target.value)} />
      {lista && <datalist id={`l-${k}`}>{lista.map((o) => <option key={o} value={o} />)}</datalist>}
    </label>
  );
  const escolha = (k: 'dono' | 'grupo' | 'categoria' | 'manga' | 'caimento', t: string, ops: string[]) => (
    <label className="campo" htmlFor={`p-${k}`}><span>{R({ k, t })}</span>
      <select id={`p-${k}`} value={c[k]} onChange={(e) => por(k, e.target.value)}>
        <option value="">Escolher…</option>{[...new Set([...(c[k] ? [c[k]] : []), ...ops])].map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
  const varias = (k: 'cores' | 'tecido' | 'estampa' | 'estacoes' | 'ocasioes' | 'estilos' | 'uso', t: string, ops: readonly string[]) =>
    <Varias id={`p-${k}`} rotulo={R({ k, t })} opcoes={ops} valor={c[k]} onMudar={(v) => por(k, v)} />;

  return (
    <Folha titulo={peca ? peca.nome : 'Registrar peça'} larga onFechar={onFechar} rodape={<>
      {peca && <Confirmar certeza="Apagar mesmo?" disabled={salvando} onSim={apagar}>Apagar</Confirmar>}
      {peca && <a href={peca.notionUrl} target="_blank" rel="noreferrer">Abrir no Notion</a>}
      <button type="button" className="cheio" disabled={salvando || (!peca && !original) || (!!etapa && !verOriginal)} onClick={salvar}>
        {salvando ? 'Salvando…' : etapa && !verOriginal ? 'Tratando a foto…' : 'Salvar'}
      </button>
    </>}>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="ficha">
        <div className="lado">
          <div className="foto" aria-busy={!!etapa}>
            {mostra ? <img src={mostra} alt="Foto da peça" /> : <p>Tire uma foto da peça. Pode estar amassada: o app alisa, troca o fundo e deixa em alta definição.</p>}
            {etapa && <span className="tratando" role="status">{etapa}</span>}
          </div>
          {etapa && <small>Pode levar uns 2 minutos. Deixe o app aberto e vá conferindo os campos.</small>}
          {tratada && !etapa && <small>{nota || 'A IA refaz a imagem. Compare logo, estampa e cor com a original.'}{original && ' Para salvar sem o tratamento, deixe marcada a foto original.'}</small>}
          {erroFoto && <p className="erro" role="alert">{erroFoto}</p>}
          {(podeComparar || etapa) && <div className="chips quebra"><button type="button" aria-pressed={!verOriginal} onClick={() => setVerOriginal(false)}>Foto tratada</button><button type="button" aria-pressed={verOriginal} onClick={() => setVerOriginal(true)}>Foto original</button></div>}
          <div className="linha">
            <BotaoFoto id="p-foto" className={mostra ? '' : 'cheio'} disabled={salvando} onFotos={novaFoto}>{mostra ? 'Trocar foto' : 'Tirar ou escolher foto'}</BotaoFoto>
            {mostra && !etapa && <button type="button" onClick={tratarExistente}>{tratada ? 'Tratar de novo' : 'Tratar foto'}</button>}
            {mostra && !lendo && <button type="button" onClick={preencher}>Preencher campos</button>}
          </div>
          {mostra && <>
            <BotaoFoto id="p-extra" varias disabled={salvando || extras.length >= 4} onFotos={novosExtras}>Ler etiqueta ou nota fiscal</BotaoFoto>
            <small>{extras.length ? `${extras.length} ${extras.length === 1 ? 'foto lida' : 'fotos lidas'} além da peça.` : 'Com a etiqueta e a nota, o app preenche tamanho, tecido, loja, preço e data.'}</small>
          </>}
        </div>
        <fieldset disabled={salvando} className="campos">
          {lendo && <p className="lendo inteiro" role="status">Lendo a peça e preenchendo os campos…</p>}
          {escolha('dono', 'De quem é', dados.pessoas.map((p) => p.nome))}
          {escolha('categoria', 'Tipo', op.categoria)}
          {escolha('grupo', 'Grupo', op.grupo)}
          {texto('tamanho', 'Tamanho')}
          {texto('marca', 'Marca', op.marca)}
          {texto('loja', 'Onde comprei', [...new Set(dados.pecas.map((p) => p.loja).filter(Boolean))])}
          <label className="campo" htmlFor="p-preco"><span><R k="preco" t="Quanto paguei (R$)" /></span><input id="p-preco" inputMode="decimal" value={precoTxt} onChange={(e) => { tocados.current.add('preco'); setPrecoTxt(e.target.value); }} /></label>
          <label className="campo" htmlFor="p-data"><span><R k="dataCompra" t="Data da compra" /></span><input id="p-data" type="date" value={c.dataCompra} onChange={(e) => por('dataCompra', e.target.value)} /></label>
          {impermeabiliza(c) && (
            <div className="campo inteiro imper">
              <label htmlFor="p-imper">Impermeabilizado em{c.impermeabilizado && <em> {haQuanto(c.impermeabilizado)}</em>}</label>
              <div className="linha"><input id="p-imper" type="date" value={c.impermeabilizado} onChange={(e) => por('impermeabilizado', e.target.value)} /><button type="button" onClick={() => por('impermeabilizado', hojeISO())}>Feito hoje</button></div>
            </div>
          )}
          {varias('uso', 'Uso', USOS)}
          {varias('cores', 'Cores', op.cores)}
          {varias('tecido', 'Tecido ou material', op.tecido)}
          {varias('estacoes', 'Estações', op.estacoes)}
          {varias('ocasioes', 'Ocasiões', op.ocasioes)}
          {varias('estampa', 'Estampa', op.estampa)}
          {varias('estilos', 'Estilo', op.estilos)}
          {escolha('manga', 'Manga', op.manga)}
          {escolha('caimento', 'Caimento', op.caimento)}
          {texto('nome', 'Nome')}
          {texto('codigo', 'Código do produto')}
          <label className="campo inteiro" htmlFor="p-notas"><span>Notas</span><textarea id="p-notas" rows={3} value={c.notas} onChange={(e) => por('notas', e.target.value)} /></label>
          {peca?.status.includes('Na lavanderia') && <p className="inteiro">Está na lavanderia{peca.lavanderiaAte && `, com volta prevista para ${dataBR(peca.lavanderiaAte)}`}.</p>}
        </fieldset>
      </div>
    </Folha>
  );
}
