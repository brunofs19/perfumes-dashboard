import { conferirPeca, conferirPonto, descreverPeca } from './claude';
import { consertar, fotografar, type Close } from './gemini';
import { ampliarPonto, fundoBranco, ladoMaior, medidas, montar, naFoto, paraClaude, paraIA, paraWebp, recortar, remendar, type Caixa, type Remendo } from './imagem';
import { fraseDoErro } from './rota';
import type { Passo } from './tipos';

const TEMPO = 270_000; // a rota é encerrada em 300 s
type Conserto = { nomes: string[]; pedido: string; caixa: Caixa; closes: Close[] };

const lista = (v: string[]) => v.join(', ').replace(/, ([^,]*)$/, ' e $1');
/** Pontos vizinhos viram um conserto só: dois remendos por cima um do outro se estragam. */
function juntar(v: Conserto[]): Conserto[] {
  const r: Conserto[] = [];
  for (const x of v) {
    const y = r.find((o) => {
      const p = 8 + 0.35 * Math.max(ladoMaior(o.caixa), ladoMaior(x.caixa));
      return o.caixa.x0 - p < x.caixa.x1 && x.caixa.x0 - p < o.caixa.x1 && o.caixa.y0 - p < x.caixa.y1 && x.caixa.y0 - p < o.caixa.y1;
    });
    if (!y) { r.push({ ...x }); continue; }
    const a = y.caixa, b = x.caixa;
    y.caixa = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
    y.nomes = [...y.nomes, ...x.nomes]; y.pedido += ` ${x.pedido}`; y.closes = [...new Set([...y.closes, ...x.closes])];
  }
  return r;
}

/**
 * Da foto de celular à foto de catálogo: o Claude descreve a peça e acha os detalhes, o Google refotografa com os closes à vista,
 * o Claude compara com a peça real e o Google refaz só o que saiu diferente. Sem o Claude, a foto sai do mesmo jeito, só que sem conferência.
 */
export async function tratarPeca(entrada: Buffer, marca: string, passo: (p: Passo) => void, sinal: AbortSignal): Promise<void> {
  const fim = Date.now() + TEMPO, resta = () => fim - Date.now();
  const mostrar = async (b: Buffer) => passo({ foto: (await paraWebp(b, 2048, 90)).toString('base64') });
  const foto = await paraIA(entrada, 3072), vista = await paraClaude(foto);

  passo({ etapa: 'Vendo cada detalhe da peça…' });
  let falha = '';
  const ficha = await descreverPeca(vista, marca, { prazo: 70_000, sinal }).catch((e) => { falha = fraseDoErro(e); return null; });
  sinal.throwIfAborted();
  const caixa = ficha && naFoto(ficha.caixa, vista);
  const peca = caixa ? await recortar(foto, caixa, 0.05, 2048, false) : await paraIA(foto, 2048);
  const closes: Close[] = [];
  for (const d of ficha?.detalhes ?? []) {
    const c = naFoto(d.caixa, vista);
    if (c) closes.push({ nome: d.nome, descricao: d.descricao, texto: d.texto, foto: await recortar(foto, c, 0.4, 1024), mini: await recortar(foto, c, 0.4, 640) });
  }

  passo({ etapa: 'Criando a foto de estúdio…' });
  const criar = async (ajuste: string, prazo: number) => fundoBranco(await fotografar(peca, ficha, closes, ajuste, { prazo, sinal }));
  let img = await criar('', 130_000);
  await mostrar(img);
  if (!ficha) return passo({ nota: `O Claude não conferiu esta foto. ${falha}` });

  const miudo = await paraIA(peca, 1400);
  const conferir = async () => {
    passo({ etapa: 'Comparando com a peça real…' });
    const v = await paraClaude(img), m = await medidas(img);
    const c = await conferirPeca(miudo, closes, v, ficha.apresentacao, { prazo: Math.min(70_000, resta()), sinal });
    const todos = c.consertos.slice(0, 3).flatMap((x): Conserto[] => {
      const onde = naFoto(x.caixa, v);
      return onde ? [{ nomes: [x.nome.trim()], pedido: x.pedido.trim(), caixa: onde, closes: closes[x.close - 1] ? [closes[x.close - 1]] : [] }] : [];
    });
    const cabe = (x: Conserto) => ladoMaior(x.caixa) < 0.42 * Math.min(m.width, m.height); // maior que isso não dá para ampliar: refaz a foto
    return { refazer: [c.refazer.trim(), ...todos.filter((x) => !cabe(x)).map((x) => x.pedido)].filter(Boolean).join(' '), consertos: juntar(todos.filter(cabe)) };
  };
  try {
    let c = await conferir();
    if (c.refazer && resta() > 130_000) {
      passo({ etapa: 'Fotografando de novo com os ajustes…' });
      // Os pontos errados também entram no pedido: a foto nova pode já sair certa.
      const nova = await criar([c.refazer, ...c.consertos.map((x) => x.pedido)].join(' '), 90_000).catch((e) => { fraseDoErro(e); return null; });
      if (nova) { img = nova; await mostrar(img); c = await conferir(); }
    }
    const diferentes: string[] = [];
    if (c.consertos.length) {
      passo({ etapa: `Acertando ${lista(c.consertos.flatMap((x) => x.nomes))}…` });
      const base = img;
      const feitos = await Promise.all(c.consertos.map(async (x) => {
        const textos = x.closes.map((k) => k.texto).filter(Boolean);
        const reais = x.closes.length ? x.closes : [{ nome: 'peça inteira', texto: '', foto: peca, mini: miudo }];
        let pedido = x.pedido, remendo: Remendo | null = null, certo = false;
        for (let i = 0; i < 2 && !certo && resta() > 40_000; i++) {
          try {
            const r = await remendar(base, await consertar(await ampliarPonto(base, x.caixa), reais.map((k) => k.foto), pedido, textos, { prazo: Math.min(80_000, resta() - 20_000), sinal }), x.caixa);
            if (!r) { console.error('conserto fora do lugar', x.nomes); continue; }
            remendo = r;
            const perto = await recortar(await montar(base, [r]), x.caixa, 0.5, 640);
            const v = await conferirPonto(reais, perto, { prazo: Math.min(40_000, resta()), sinal }).catch((e) => { fraseDoErro(e); return null; });
            if (!v) break; // sem conferência, outra tentativa não ajuda
            certo = v.certo;
            pedido = `${x.pedido} The previous attempt was still wrong: ${v.falta}`;
          } catch (e) { sinal.throwIfAborted(); fraseDoErro(e); }
        }
        if (!certo) diferentes.push(...x.nomes);
        return remendo;
      }));
      img = await montar(base, feitos.filter((r): r is Remendo => !!r));
      await mostrar(img);
    }
    passo({
      nota: diferentes.length ? `Compare com a original, porque pode estar diferente: ${lista(diferentes)}. Se precisar, toque em "Tratar de novo".`
        : c.refazer ? 'A foto pode não ter ficado igual à peça. Compare com a original e, se precisar, toque em "Tratar de novo".'
        : `Conferida com a foto real${closes.length ? `: ${lista(closes.map((k) => k.nome))}` : ''}.`,
    });
  } catch (e) {
    sinal.throwIfAborted();
    passo({ nota: `Não deu para conferir os detalhes. ${fraseDoErro(e)}` });
  }
}
