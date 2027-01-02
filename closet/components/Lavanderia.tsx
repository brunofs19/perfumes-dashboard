'use client';
import { useState } from 'react';
import type { Identificada, Peca, Remessa } from '@/lib/tipos';
import { Icone } from './icones';
import { Acao, BotaoFoto, Confirmar, Folha, Miniatura, Nome, Seletor, Tira, Vazio, api, dataBR, hojeISO, msg, prepararFoto, useCloset, useSaida } from './ui';
import { useTela } from './voltar';

type Resposta = { remessa: Remessa; pecas: Peca[] };
const useAplicar = () => {
  const { mudar } = useCloset();
  return (r: Partial<Resposta>) => mudar((d) => {
    const m = new Map((r.pecas ?? []).map((p) => [p.id, p])), x = r.remessa;
    return { ...d, pecas: d.pecas.map((p) => m.get(p.id) ?? p), remessas: !x ? d.remessas : d.remessas.some((y) => y.id === x.id) ? d.remessas.map((y) => (y.id === x.id ? x : y)) : [x, ...d.remessas] };
  });
};

export default function Lavanderia() {
  const { dados, avisar } = useCloset();
  const aplicar = useAplicar();
  const [nova, setNova] = useState(false);
  const [aberta, setAberta] = useState('');
  const [indo, setIndo] = useState('');
  const abertas = dados.remessas.filter((r) => r.situacao !== 'Devolvida'), fechadas = dados.remessas.filter((r) => r.situacao === 'Devolvida');
  const emRemessa = new Set(abertas.flatMap((r) => r.pecas));
  const soltas = dados.pecas.filter((p) => p.status.includes('Na lavanderia') && !emRemessa.has(p.id));
  const r = dados.remessas.find((x) => x.id === aberta);
  if (r) return <Detalhe key={r.id} r={r} onFechar={() => setAberta('')} />;
  const cartao = (x: Remessa) => {
    const total = x.pecas.length + x.avulsas.length, falta = x.pecas.length - x.devolvidas.length, fim = x.situacao === 'Devolvida';
    const atrasada = !fim && !!x.previsao && x.previsao < hojeISO();
    return (
      <button type="button" key={x.id} className="pasta" onClick={() => setAberta(x.id)}>
        <Tira pecas={x.pecas.map((id) => dados.pecas.find((p) => p.id === id))} />
        <h3>{x.nome}</h3>
        <span>{fim ? (falta ? `Encerrada com ${falta} sem voltar` : 'Tudo voltou') : falta ? `${falta === 1 ? 'Falta' : 'Faltam'} ${falta} de ${total} ${total === 1 ? 'peça' : 'peças'}` : 'Tudo voltou, falta encerrar'}</span>
        <small>{x.previsao && !fim ? `Volta prevista para ${dataBR(x.previsao)}. ` : `Enviada em ${dataBR(x.enviado)}. `}{x.temNota ? 'Nota conferida.' : 'Sem nota.'}</small>
        {atrasada && <b className="selo fixo">Atrasada</b>}
      </button>
    );
  };
  const enviar = <Acao icone="camera" className="cheio" onClick={() => setNova(true)}>Enviar roupas</Acao>;
  const nada = !abertas.length && !soltas.length;
  return (
    <>
      <div className="barra"><h2>Lavanderia</h2>{!nada && enviar}</div>
      {nada && <Vazio titulo="Nada na lavanderia" texto="Antes de enviar, fotografe as roupas. O app reconhece cada peça e marca como na lavanderia.">{enviar}</Vazio>}
      {abertas.length > 0 && <div className="pastas">{abertas.map(cartao)}</div>}
      {soltas.length > 0 && <section><h2>Marcadas fora de uma remessa</h2><ul className="lista">{soltas.map((p) => (
        <li key={p.id}><div className="item"><Miniatura p={p} /><Nome p={p}>{p.lavanderiaAte && <small>Volta prevista para {dataBR(p.lavanderiaAte)}</small>}</Nome></div>
          <button type="button" disabled={!!indo} aria-label={`${p.nome} voltou`} onClick={async () => { setIndo(p.id); try { aplicar(await api('/api/lavanderia/voltou', { json: { pecas: [p.id] } })); } catch (e) { avisar(msg(e)); } setIndo(''); }}>{indo === p.id ? 'Salvando…' : 'Voltou'}</button></li>
      ))}</ul></section>}
      {fechadas.length > 0 && <section><h2>Devolvidas</h2><div className="pastas">{fechadas.map(cartao)}</div></section>}
      {nova && <Nova onFechar={() => setNova(false)} onPronta={(x) => { aplicar(x); setNova(false); setAberta(x.remessa.id); avisar('Peças marcadas como na lavanderia.'); }} />}
    </>
  );
}

type Linha = { chave: string; descricao: string; candidatos: string[]; escolha: string; certeza: string };
const AVULSA = '-', FORA = 'x';

function Nova({ onFechar, onPronta }: { onFechar: () => void; onPronta: (r: Resposta) => void }) {
  const { dados } = useCloset();
  const [fotos, setFotos] = useState<Blob[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [previsao, setPrevisao] = useState('');
  const [indo, setIndo] = useState('');
  const [erro, setErro] = useState('');
  const [seletor, setSeletor] = useState(false);
  const livres = dados.pecas.filter((p) => !p.status.includes('Na lavanderia') && !p.status.includes('Arquivado'));
  const ids = linhas.map((l) => l.escolha).filter((e) => e !== AVULSA && e !== FORA);
  const avulsas = linhas.filter((l) => l.escolha === AVULSA).map((l) => l.descricao);
  const [fechar, pergunta] = useSaida(linhas.length > 0, onFechar, 'Estas peças ainda não foram marcadas na lavanderia.');
  const por = (chave: string, escolha: string) => setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, escolha } : l)));

  async function ler(fs: File[]) {
    setErro(''); setIndo('ler');
    try {
      if (fotos.length + fs.length > 6) throw new Error('São até 6 fotos por remessa.');
      const novas = await Promise.all(fs.map((f) => prepararFoto(f, 1600, 0.78)));
      const form = new FormData(); novas.forEach((b) => form.append('foto', b, 'lavanderia.jpg'));
      const r = await api<{ itens: Identificada[] }>('/api/lavanderia/identificar', { form });
      setFotos((a) => [...a, ...novas]);
      setLinhas((ls) => {
        const usadas = new Set(ls.map((l) => l.escolha));
        return [...ls, ...r.itens.map((i, n) => {
          const livre = i.candidatos.find((c) => !usadas.has(c)) ?? AVULSA;
          usadas.add(livre);
          return { chave: `${Date.now()}-${n}`, descricao: i.descricao, candidatos: i.candidatos, escolha: livre, certeza: livre === i.candidatos[0] ? i.certeza : 'baixa' };
        })];
      });
      if (!r.itens.length) setErro('Não reconheci nenhuma roupa nesta foto. Tente com mais luz ou adicione as peças à mão.');
    } catch (e) { setErro(msg(e)); }
    setIndo('');
  }
  async function salvar() {
    setErro(''); setIndo('salvar');
    try {
      const form = new FormData();
      form.append('dados', JSON.stringify({ previsao, pecas: ids, avulsas }));
      fotos.forEach((b) => form.append('foto', b, 'lavanderia.jpg'));
      onPronta(await api('/api/lavanderia', { form }));
    } catch (e) { setErro(msg(e)); setIndo(''); }
  }
  return (
    <Folha titulo="Enviar para a lavanderia" forma="larga" onFechar={() => { if (indo !== 'salvar') fechar(); }} rodape={<button type="button" className="cheio" disabled={!!indo || !(ids.length + avulsas.length)} onClick={salvar}>{indo === 'salvar' ? 'Marcando as peças…' : `Marcar ${ids.length + avulsas.length} na lavanderia`}</button>}>
      <p>Espalhe as roupas para que todas apareçam. Uma foto pode ter várias peças.</p>
      <div className="linha">
        <BotaoFoto id="lav-foto" varias className={fotos.length ? '' : 'cheio'} disabled={!!indo} onFotos={ler}><Icone nome="camera" />{fotos.length ? 'Mais fotos' : 'Fotografar roupas'}</BotaoFoto>
        <button type="button" disabled={!!indo} onClick={() => setSeletor(true)}>Adicionar à mão</button>
        <label htmlFor="lav-prev">Previsão de volta<input id="lav-prev" type="date" min={hojeISO()} value={previsao} onChange={(e) => setPrevisao(e.target.value)} /></label>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {indo === 'ler' && <p role="status">Reconhecendo as peças…</p>}
      {linhas.map((l) => (
        <div className="reconhecida" key={l.chave}>
          <p><b>{l.descricao}</b>{l.certeza !== 'alta' && l.escolha !== AVULSA && l.escolha !== FORA && <em> confira</em>}</p>
          <div className="opcoes" role="group" aria-label={l.descricao}>
            {l.candidatos.map((id) => { const p = dados.pecas.find((x) => x.id === id); return p && (
              <button type="button" className="peca" key={id} aria-pressed={l.escolha === id} disabled={l.escolha !== id && ids.includes(id)} onClick={() => por(l.chave, id)}><Miniatura p={p} /><Nome p={p} /></button>
            ); })}
            <div className="chips quebra"><button type="button" aria-pressed={l.escolha === AVULSA} onClick={() => por(l.chave, AVULSA)}>Não cadastrada</button><button type="button" aria-pressed={l.escolha === FORA} onClick={() => por(l.chave, FORA)}>Não enviar</button></div>
          </div>
        </div>
      ))}
      {seletor && <Seletor titulo="Peças para a lavanderia" pecas={livres} marcadas={ids} onFechar={() => setSeletor(false)} onPronto={(sel) => {
        setLinhas((ls) => [
          ...ls.map((l) => (l.escolha === AVULSA || l.escolha === FORA || sel.includes(l.escolha) ? l : { ...l, escolha: FORA })),
          ...sel.filter((id) => !ids.includes(id)).map((id) => ({ chave: `m-${id}-${Date.now()}`, descricao: dados.pecas.find((p) => p.id === id)!.nome, candidatos: [id], escolha: id, certeza: 'alta' })),
        ]);
        setSeletor(false);
      }} />}
      {pergunta}
    </Folha>
  );
}

function Detalhe({ r, onFechar }: { r: Remessa; onFechar: () => void }) {
  const { dados, avisar } = useCloset();
  useTela(onFechar);
  const aplicar = useAplicar();
  const [indo, setIndo] = useState('');
  const [erro, setErro] = useState('');
  const fazer = async (k: string, f: () => Promise<Resposta>) => { setIndo(k); setErro(''); try { aplicar(await f()); return true; } catch (e) { setErro(msg(e)); return false; } finally { setIndo(''); } };
  const marcar = (devolvidas: string[], encerrar = false) => api<Resposta>(`/api/lavanderia/${r.id}`, { method: 'PATCH', json: { devolvidas, encerrar } });
  const fechada = r.situacao === 'Devolvida';
  return (
    <div className="mala">
      <div className="barra"><Acao icone="voltar" className="leve" onClick={onFechar}>Voltar</Acao><a className="fora" href={r.notionUrl} target="_blank" rel="noreferrer">Abrir no Notion</a></div>
      <div className="resumo"><h2>{r.nome}</h2><p>Enviada em {dataBR(r.enviado)}{r.previsao && `, volta prevista para ${dataBR(r.previsao)}`}.{fechada && ' Remessa encerrada.'}</p></div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="duas">
        <section>
          <h3>O que voltou</h3>
          <ul className="lista">
            {r.pecas.map((id) => { const p = dados.pecas.find((x) => x.id === id); return (
              <li key={id}><label htmlFor={`d-${id}`}><input id={`d-${id}`} type="checkbox" disabled={!!indo} checked={r.devolvidas.includes(id)} onChange={(e) => fazer(id, () => marcar(e.target.checked ? [...r.devolvidas, id] : r.devolvidas.filter((x) => x !== id)))} />{p ? <><Miniatura p={p} /><Nome p={p}>{indo === id && <small>Salvando…</small>}</Nome></> : <span>Peça apagada do closet</span>}</label></li>
            ); })}
            {r.avulsas.map((a, n) => <li key={`${a}-${n}`}><div className="item"><span>{a}<small>Não cadastrada</small></span></div></li>)}
          </ul>
          {!fechada && <div className="linha">
            {r.devolvidas.length < r.pecas.length && <button type="button" disabled={!!indo} onClick={() => fazer('tudo', () => marcar(r.pecas))}>{indo === 'tudo' ? 'Salvando…' : 'Tudo voltou'}</button>}
            <Confirmar certeza={r.devolvidas.length < r.pecas.length ? 'Encerrar com peças faltando?' : 'Encerrar mesmo?'} disabled={!!indo} onSim={() => fazer('fim', () => marcar(r.devolvidas, true))}>Encerrar remessa</Confirmar>
          </div>}
        </section>
        <section>
          <h3>Nota da lavanderia</h3>
          {r.conferencia ? <p className="conferencia">{r.conferencia}</p> : <p>Fotografe a nota e o app compara com as {r.pecas.length + r.avulsas.length} peças que você enviou.</p>}
          {r.valor != null && <p><b>Total: {r.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b></p>}
          <BotaoFoto id="lav-nota" className={r.temNota ? '' : 'cheio'} disabled={!!indo} onFotos={([f]) => fazer('nota', async () => {
            const form = new FormData(); form.append('nota', await prepararFoto(f, 2400, 0.88), 'nota.jpg');
            return api(`/api/lavanderia/${r.id}/nota`, { form });
          }).then((ok) => ok && avisar('Nota conferida.'))}><Icone nome="camera" />{indo === 'nota' ? 'Comparando…' : r.temNota ? 'Enviar outra nota' : 'Conferir nota'}</BotaoFoto>
        </section>
      </div>
    </div>
  );
}
