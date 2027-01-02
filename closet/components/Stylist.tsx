'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Fala, Look, LookSugerido, Peca, Resposta } from '@/lib/tipos';
import { Composicao, arrumar } from './Looks';
import { Icone } from './icones';
import { Acao, Folha, api, estacaoAgora, hojeISO, msg, rotulo, useCloset } from './ui';

const COMECOS = ['Trabalho hoje', 'Almoço no fim de semana', 'Jantar especial', 'Treino', 'Viagem de avião', 'Me surpreenda'];

/** Botão do closet que abre a conversa com o stylist. A conversa continua ali enquanto o app está aberto. */
export default function Stylist() {
  const { dados, dono, mudar, avisar, montarIdeia } = useCloset();
  const [aberto, setAberto] = useState(false);
  const [escolhida, setEscolhida] = useState('');
  const [conversa, setConversa] = useState<Fala[]>([]);
  const [escrito, setEscrito] = useState('');
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  const [salvos, setSalvos] = useState<Record<string, 'indo' | 'sim'>>({});
  const vez = useRef(0), ultima = useRef<HTMLParagraphElement>(null);
  const mapa = useMemo(() => new Map(dados.pecas.map((p) => [p.id, p])), [dados.pecas]);
  const para = dono || escolhida || dados.pessoas[0]?.nome || '';
  const recomecar = () => { vez.current++; setConversa([]); setErro(''); setIndo(false); setSalvos({}); };
  useEffect(recomecar, [para]); // cada pessoa tem o seu armário
  const falas = conversa.length;
  useEffect(() => { if (aberto) ultima.current?.scrollIntoView({ block: 'start' }); }, [aberto, falas, indo]);

  async function enviar(c: Fala[]) {
    const n = ++vez.current;
    setConversa(c); setErro(''); setIndo(true);
    try {
      const r = await api<Resposta>('/api/stylist', { json: { dono: para, conversa: c, dia: hojeISO(), estacao: estacaoAgora() } });
      if (n === vez.current) setConversa([...c, r]);
    } catch (e) { if (n === vez.current) setErro(msg(e)); }
    if (n === vez.current) setIndo(false);
  }
  const dizer = (t: string) => {
    if (indo || !t.trim()) return;
    // Pergunta que ficou sem resposta sai da conversa: a nova entra no lugar dela.
    enviar([...(conversa.length && 'eu' in conversa[conversa.length - 1] ? conversa.slice(0, -1) : conversa), { eu: t.trim() }]); setEscrito('');
  };
  async function salvar(l: LookSugerido, k: string, ps: Peca[]) {
    setSalvos((s) => ({ ...s, [k]: 'indo' }));
    try {
      const form = new FormData(), itens = arrumar(ps);
      form.append('dados', JSON.stringify({ nome: l.nome, dono: para, uso: l.uso, pecas: itens.map((i) => i.id), montagem: itens.map(({ x, y, l: largura }) => ({ x, y, l: largura })) }));
      const r = await api<Look>('/api/looks', { form });
      mudar((d) => ({ ...d, looks: [r, ...d.looks] })); setSalvos((s) => ({ ...s, [k]: 'sim' })); avisar('Look salvo.');
    } catch (e) { setSalvos(({ [k]: _, ...s }) => s); setErro(msg(e)); }
  }

  const fim = conversa[conversa.length - 1];
  const atalhos = indo || erro ? [] : !fim ? COMECOS : 'eu' in fim ? [] : fim.atalhos;
  const deQuem = conversa.reduce((u, f, i) => ('eu' in f ? i : u), -1); // a última pergunta fica no alto da tela
  return (
    <>
      <button type="button" className="pedir-look" aria-haspopup="dialog" onClick={() => setAberto(true)}>
        <Icone nome="brilho" /><span><b>O que vestir hoje?</b><small>{indo ? 'O Claude está montando os looks…' : falas ? 'Continuar a conversa com o stylist' : 'Peça um look ao Claude'}</small></span><Icone nome="avancar" />
      </button>
      {aberto && (
        <Folha titulo="Stylist" sub={`Looks com as peças de ${para}`} forma="larga" onFechar={() => setAberto(false)} rodape={
          <form className="dizer" onSubmit={(e) => { e.preventDefault(); dizer(escrito); }}>
            <input id="stylist-texto" aria-label="O que você precisa" value={escrito} maxLength={500} autoComplete="off" enterKeyHint="send" placeholder={falas ? 'Peça um ajuste ou outro look' : 'Ex.: jantar hoje, está frio'} onChange={(e) => setEscrito(e.target.value)} />
            <button className="cheio" disabled={indo || !escrito.trim()}>Enviar</button>
          </form>}>
          {!falas && <p className="abertura">Para onde você vai? Conte a ocasião, o clima ou uma peça que quer usar.</p>}
          {!falas && !dono && dados.pessoas.length > 1 && <label className="para-quem" htmlFor="stylist-quem">Para quem<select id="stylist-quem" value={para} onChange={(e) => setEscolhida(e.target.value)}>{dados.pessoas.map((p) => <option key={p.id}>{p.nome}</option>)}</select></label>}
          <div className="conversa" role="log" aria-label="Conversa com o stylist">
            {conversa.map((f, i) => ('eu' in f ? <p key={i} ref={i === deQuem ? ultima : undefined} className="eu">{f.eu}</p> : (
              <div key={i} className="stylist">
                <p>{f.mensagem}</p>
                {f.looks.length > 0 && <div className="ideias">{f.looks.map((l, n) => {
                  const k = `${i}.${n}`, ps = l.pecas.map((id) => mapa.get(id)).filter((p): p is Peca => !!p);
                  return (
                    <article key={k}>
                      <Composicao itens={arrumar(ps)} mapa={mapa} />
                      <h3>{l.nome}<small>{l.uso}</small></h3>
                      <p>{l.motivo}</p>
                      <ul>{ps.map((p) => { const r = rotulo(p); return <li key={p.id}><b>{r.titulo}</b>{r.resto && ` ${r.resto}`}</li>; })}</ul>
                      <div className="par">
                        <button type="button" className="cheio" disabled={!!salvos[k]} onClick={() => salvar(l, k, ps)}>{salvos[k] === 'sim' ? 'Salvo em Looks' : salvos[k] ? 'Salvando…' : 'Salvar look'}</button>
                        <button type="button" onClick={() => { setAberto(false); montarIdeia(l, para); }}>Abrir no quadro</button>
                      </div>
                    </article>
                  );
                })}</div>}
              </div>
            )))}
            {indo && <p className="pensando" role="status">Olhando o armário e combinando as cores… pode levar até um minuto.</p>}
          </div>
          {erro && <div className="erro" role="alert"><p>{erro}</p>{fim && 'eu' in fim && <button type="button" onClick={() => enviar(conversa)}>Tentar de novo</button>}</div>}
          {atalhos.length > 0 && <div className="chips quebra" role="group" aria-label="Sugestões de pedido">{atalhos.map((a) => <button type="button" key={a} onClick={() => dizer(a)}>{a}</button>)}</div>}
          {falas > 0 && !indo && <div><Acao icone="mais" className="leve" onClick={recomecar}>Nova conversa</Acao></div>}
        </Folha>
      )}
    </>
  );
}
