'use client';
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { avisos, faixaDe, mesDe } from '@/lib/colecoes';
import type { Peca, Perfume, Relogio } from '@/lib/tipos';
import { disponivel } from '@/lib/uso';
import Usei from './Usei';
import { Acao, Chips, Folha, Foto, type Forma, dataBR, fotoDe, haQuanto, hojeISO, urlFoto, useCloset } from './ui';

type Botao = ButtonHTMLAttributes<HTMLButtonElement>;
const comFoto = (p: Peca) => !!(p.foto || p.original);
/** A foto do closet já vem no padrão das outras peças; sem ela, vale a da tabela de relógios. */
const fotoRelogio = (r: Relogio, p: Peca | undefined, t: Forma) => (p && comFoto(p) ? fotoDe(p, t) : urlFoto(r, r.foto, t));

function Nicho({ nome, rotulo, src, children, ...resto }: { nome: string; rotulo: string; src: string; children?: ReactNode } & Botao) {
  const [pronta, setPronta] = useState(false);
  return (
    <button type="button" aria-label={nome} title={nome} {...resto} className={`peca gaveta nicho ${pronta ? 'pronta' : ''}`}>
      <span className="corpo">{src ? <Foto src={src} alt="" onLoad={() => setPronta(true)} /> : <i>Sem foto</i>}</span>
      {children}
      <span className="etiqueta"><b>{rotulo}</b></span>
    </button>
  );
}
export function CartaoRelogio({ r, pecas, ...resto }: { r: Relogio; pecas: Peca[] } & Botao) {
  const aviso = avisos(r, hojeISO())[0];
  return <Nicho nome={[`${r.marca} ${r.modelo}`, aviso].filter(Boolean).join(', ')} rotulo={r.modelo || r.marca} src={fotoRelogio(r, pecas.find(comFoto), 'nicho')} {...resto}>{aviso && <b className="selo">{aviso}</b>}</Nicho>;
}
const NIVEL: Record<string, string> = { 1: 'Cheio', 0.75: 'Três quartos', 0.5: 'Metade', 0.25: 'Um quarto', 0: 'Vazio' };
const Nivel = ({ n }: { n: number }) => <span className="nivel" aria-hidden="true"><i style={{ width: `${n * 100}%` }} /></span>;
export function CartaoPerfume({ p, ...resto }: { p: Perfume } & Botao) {
  return <Nicho nome={[`${p.marca} ${p.nome}`, p.nivel != null && `nível: ${NIVEL[p.nivel].toLowerCase()}`].filter(Boolean).join(', ')} rotulo={p.nome} src={urlFoto(p, p.foto, 'nicho')} {...resto}>{p.nivel != null && <Nivel n={p.nivel} />}</Nicho>;
}

const Fatos = ({ l }: { l: [string, ReactNode][] }) => <dl className="fatos">{l.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const Fora = ({ href, children }: { href: string; children: ReactNode }) => href ? <a className="botao" href={href} target="_blank" rel="noreferrer">{children}</a> : null;
const dinheiro = (v: number | null, currency: 'BRL' | 'USD') => v != null && v.toLocaleString('pt-BR', { style: 'currency', currency, maximumFractionDigits: Number.isInteger(v) ? 0 : 2 });
const juntos = (...l: (string | false)[]) => l.filter(Boolean).join(', ');

function Valor({ r }: { r: Relogio }) {
  const f = faixaDe(r.faixa), u = r.usadoUSD, larga = f.min != null && f.max! > f.min, dentro = larga && u != null && u >= f.min! && u <= f.max!;
  return (
    <>
      <div className="contador mercado">
        <p>Preço de usado</p>
        <p>{u != null ? <b>{dinheiro(u, 'USD')}</b> : 'Ainda sem preço na tabela'}</p>
        {larga && <span className="faixa" aria-hidden="true">{dentro && <i style={{ left: `${((u! - f.min!) / (f.max! - f.min!)) * 100}%` }} />}</span>}
        {f.min != null && <p className="pontas">{larga ? <><span>Mínimo {dinheiro(f.min, 'USD')}</span><span>Máximo {dinheiro(f.max, 'USD')}</span></> : <span>Um anúncio, {dinheiro(f.min, 'USD')}</span>}</p>}
        {r.faixa && <small>{f.min == null ? 'Sem anúncios no Chrono24' : 'Anúncios no Chrono24'}{f.quando && `, ${f.quando}`}</small>}
      </div>
      <Fatos l={[
        ['Paguei', juntos(dinheiro(r.pago, 'BRL'), dinheiro(r.pagoUSD, 'USD'))], ['Novo', juntos(dinheiro(r.novo, 'BRL'), dinheiro(r.novoUSD, 'USD'))],
        ['Comprado', r.compra && `${dataBR(r.compra)}, ${haQuanto(r.compra)}`], ['Decisão', r.decisao], ['Por quê', r.analise],
      ]} />
    </>
  );
}

/** O relógio visto de perto: a peça, quanto vale e os papéis, cada coisa na sua aba. */
export function VerRelogio({ r, pecas, onFechar, onPeca, onMontar }: { r: Relogio; pecas: Peca[]; onFechar: () => void; onPeca: (p: Peca) => void; onMontar: (p: Peca) => void }) {
  const { dados } = useCloset(), dele = !!dados.eu && r.dono !== dados.eu; // relógio do outro: só consulta
  const [aba, setAba] = useState('Peça'), [qual, setQual] = useState('');
  const p = pecas.find((x) => x.id === qual) ?? pecas.find(comFoto) ?? pecas[0], src = fotoRelogio(r, p, ''), notas = avisos(r, hojeISO());
  return (
    <Folha titulo={r.marca || r.modelo} sub={[r.marca && r.modelo, dele && `no armário de ${r.dono}`].filter(Boolean).join(', ')} forma="larga" onFechar={onFechar} rodape={!dele && p && <>
      <Acao icone="editar" onClick={() => onPeca(p)}>Ver no closet</Acao>
      {disponivel(p) && <Acao icone="look" className="cheio" onClick={() => onMontar(p)}>Montar look</Acao>}
    </>}>
      <div className="ficha">
        <div className="lado">
          <div className="foto colecao">{src ? <Foto key={src} src={src} alt={`${r.marca} ${r.modelo}`} /> : <p>Este relógio ainda não tem foto.</p>}</div>
          {pecas.length > 1 && <div className="pulseiras" role="group" aria-label="Pulseiras">{pecas.map((x, i) => <button type="button" key={x.id} aria-pressed={x === p} aria-label={`Foto ${i + 1}: ${x.cores.join(' e ')}`} onClick={() => setQual(x.id)}><span className="mini"><Foto src={fotoDe(x)} alt="" aviso={false} /></span></button>)}</div>}
        </div>
        <div className="sobre">
          {!dele && <Chips nome="Parte da ficha" opcoes={['Peça', 'Valor', 'Papéis']} valor={aba} onMudar={setAba} />}
          {!dele && notas.length > 0 && <p className="nota">{notas.join('. ')}.</p>}
          {aba === 'Peça' && <>
            {!dele && p && <div className="contador">
              <p role="status"><b>{p.usos}</b> {p.usos === 1 ? 'uso' : 'usos'}<small>{p.ultimoUso ? `Último uso ${haQuanto(p.ultimoUso)}` : 'Ainda sem uso registrado'}</small></p>
              <Usei pecas={[p]} feito="Usado hoje" />
            </div>}
            <Fatos l={[['Modelo', r.modelo], ['Referência', r.referencia], ['Estilo', r.estilo], ['Mostrador', r.mostrador], ['Tamanho', r.tamanho != null && `${r.tamanho.toLocaleString('pt-BR')} mm`], ['Caixa', r.material], ['Movimento', r.movimento], ['Pulseiras', r.pulseiras], ['Situação', !dele && r.status]]} />
            {r.site && <div className="par"><Fora href={r.site}>Site da marca</Fora></div>}
          </>}
          {aba === 'Valor' && <Valor r={r} />}
          {aba === 'Papéis' && <>
            <Fatos l={[['Garantia', r.garantia ? `até ${dataBR(r.garantia)}` : 'Sem data'], ['Revisão', r.revisao ? mesDe(r.revisao) : 'Sem data'], ['Estado', r.estado], ['Guardados', r.documentos], ['Nota fiscal', r.nota && !/^https?:/i.test(r.nota) && r.nota], ['Observações', r.observacoes]]} />
            <div className="par"><Fora href={/^https?:/i.test(r.nota) ? r.nota : ''}>Abrir nota fiscal</Fora><Fora href={r.manual}>Abrir manual</Fora></div>
          </>}
          {r.notionUrl && <a className="fora" href={r.notionUrl} target="_blank" rel="noreferrer">Abrir no Notion</a>}
        </div>
      </div>
    </Folha>
  );
}

export function VerPerfume({ p, onFechar }: { p: Perfume; onFechar: () => void }) {
  const { dados } = useCloset(), src = urlFoto(p, p.foto, '');
  const dele = !!dados.eu && p.dono !== dados.eu;
  return (
    <Folha titulo={p.nome} sub={[p.marca, p.concentracao, dele && `no armário de ${p.dono}`].filter(Boolean).join(', ')} forma="larga" onFechar={onFechar}>
      <div className="ficha">
        <div className="lado"><div className="foto colecao">{src ? <Foto src={src} alt={`${p.marca} ${p.nome}`} /> : <p>Este perfume ainda não tem foto.</p>}</div></div>
        <div className="sobre">
          {p.nivel != null && <div className="contador mercado"><p><b>{NIVEL[p.nivel]}</b></p><Nivel n={p.nivel} /></div>}
          <Fatos l={[
            ['Quando usar', p.ocasiao.join(', ')], ['Período', p.periodo], ['Estilo', p.estilo], ['Família', p.familia.join(', ')], ['Notas', p.notas], ['Avaliação', p.avaliacao], ['Testado', p.testado],
            ['Para quem', p.genero], ['Tipo', p.categoria], ['Tamanho', p.tamanho], ['País', p.pais], ['Comprado', dataBR(p.compra)], ['Paguei', p.pago], ['Preço', dinheiro(p.precoUSD, 'USD')],
            ['Indicado por', p.indicado], ['Situação', p.status], ['Prioridade', p.prioridade], ['Observações', p.observacoes],
          ]} />
          {p.site && <div className="par"><Fora href={p.site}>Site da marca</Fora></div>}
          {p.notionUrl && <a className="fora" href={p.notionUrl} target="_blank" rel="noreferrer">Abrir no Notion</a>}
        </div>
      </div>
    </Folha>
  );
}
