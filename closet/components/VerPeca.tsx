'use client';
import type { Peca } from '@/lib/tipos';
import { tomDe } from '@/lib/armario';
import { disponivel, impermeabiliza, usosDe } from '@/lib/uso';
import { Acao, BotaoFoto, Folha, dataBR, fotoDe, haQuanto, rotulo, useCloset } from './ui';
import { Icone } from './icones';

/** A peça vista de perto: foto grande e o que importa na hora de vestir. Editar fica a um toque. */
export default function VerPeca({ p, onFechar, onEditar }: { p: Peca; onFechar: () => void; onEditar: (foto?: File) => void }) {
  const { dados, donoDe, montarCom } = useCloset();
  const fatos: [string, React.ReactNode][] = [
    ['Tamanho', p.tamanho],
    ['Cores', p.cores.length > 0 && <span className="cores">{p.cores.map((c) => <span key={c}><i className="tom" style={{ background: tomDe(c) }} />{c}</span>)}</span>],
    ['Tecido', p.tecido.join(', ')],
    ['Uso', usosDe(p).join(', ')],
    ['Estações', p.estacoes.join(', ')],
    ['Impermeabilizado', impermeabiliza(p) && (p.impermeabilizado ? `${dataBR(p.impermeabilizado)}, ${haQuanto(p.impermeabilizado)}` : 'Ainda não')],
    ['Comprado', [p.loja, p.preco != null && p.preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), dataBR(p.dataCompra)].filter(Boolean).join(', ')],
    ['De quem é', dados.pessoas.length > 1 && donoDe(p)],
    ['Código', p.codigo], ['Notas', p.notas],
  ];
  const looks = dados.looks.filter((l) => l.pecas.includes(p.id));
  const r = rotulo(p);
  return (
    <Folha titulo={r.titulo} sub={r.tipo} forma="larga" onFechar={onFechar} rodape={<>
      <Acao icone="editar" onClick={() => onEditar()}>Editar</Acao>
      {disponivel(p) && <Acao icone="look" className="cheio" onClick={() => montarCom(p)}>Montar look</Acao>}
    </>}>
      <div className="ficha">
        <div className="lado">
          <div className="foto">
            {p.foto || p.original ? <img src={fotoDe(p, '')} alt={p.nome} /> : <p>Esta peça ainda não tem foto.</p>}
            <BotaoFoto id="v-foto" onFotos={([f]) => onEditar(f)}><Icone nome="camera" />{p.foto || p.original ? 'Trocar foto' : 'Tirar ou escolher foto'}</BotaoFoto>
          </div>
        </div>
        <div className="sobre">
          {p.status.includes('Na lavanderia') && <p className="nota">Está na lavanderia{p.lavanderiaAte && `, com volta prevista para ${dataBR(p.lavanderiaAte)}`}.</p>}
          {p.status.includes('Arquivado') && <p className="nota">Peça arquivada. Ela não entra em looks nem sugestões.</p>}
          <dl className="fatos">{fatos.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {looks.length > 0 && <p>Está {looks.length === 1 ? 'no look' : 'nos looks'} {looks.map((l) => l.nome).join(', ')}.</p>}
          <a className="fora" href={p.notionUrl} target="_blank" rel="noreferrer">Abrir no Notion</a>
        </div>
      </div>
    </Folha>
  );
}
