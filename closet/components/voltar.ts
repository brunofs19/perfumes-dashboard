'use client';
import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * O gesto de voltar desfaz uma coisa por vez: fecha a folha, depois a tela de dentro, e só então troca de aba.
 * Cada coisa aberta tem uma entrada no histórico do navegador; `acertar` iguala as duas contas depois de cada mudança.
 */
type Camada = { aba: string; fechar: () => void };
const camadas: Camada[] = [];
const alturas: Record<string, number> = {}; // até onde cada aba estava rolada
let aba = '', altura = 0, doNext: object = {}, recuando = false, espera: ReturnType<typeof setTimeout>;
const abertas = () => camadas.filter((c) => c.aba === aba);
const fundo = (): number => history.state?.camada ?? 0;

function acertar() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    const quer = abertas().length;
    // O estado do Next vai junto: sem ele, voltar para esta entrada recarregaria a página.
    for (let n = fundo() + 1; n <= quer; n++) history.pushState({ ...doNext, camada: n }, '');
    if (fundo() > quer) { recuando = true; history.go(quer - fundo()); }
  });
}

/** Avisa a aba do endereço (#looks) agora e a cada troca. Devolve como parar de ouvir. */
export function ouvirHistorico(trocar: (aba: string) => void) {
  history.scrollRestoration = 'manual'; // cada aba guarda a própria posição
  doNext = { ...history.state };
  history.replaceState({ ...doNext, camada: 0 }, ''); // página recém-aberta: nada por cima
  const conferir = (e?: Event) => {
    const nova = location.hash.slice(1) || 'closet', voltou = e?.type === 'popstate';
    // Pulou várias entradas de uma vez com uma folha aberta: fica na aba e trata como um voltar.
    if (voltou && nova !== aba && document.querySelector('dialog[open]')) { location.hash = aba; return; }
    if (nova !== aba) { alturas[aba] = altura; aba = nova; altura = alturas[nova] ?? 0; trocar(nova); }
    else if (voltou && !recuando && abertas().length > fundo()) abertas().at(-1)!.fechar();
    if (voltou) recuando = false;
    acertar();
  };
  const rolar = () => { altura = scrollY; };
  conferir();
  addEventListener('popstate', conferir); addEventListener('hashchange', conferir); addEventListener('scroll', rolar, { passive: true });
  return () => { aba = ''; removeEventListener('popstate', conferir); removeEventListener('hashchange', conferir); removeEventListener('scroll', rolar); };
}

/** Põe a aba que acabou de aparecer na altura em que ela estava. */
export function reposicionar() { scrollTo(0, alturas[aba] ?? 0); } // sem devolver nada: no Chrome novo scrollTo devolve uma promessa, e o React a tomaria por limpeza
/** Tocar na aba em que já se está: sai da tela de dentro ou, se não houver, sobe para o começo. */
export const recomecar = () => { const c = abertas().at(-1); if (c) c.fechar(); else scrollTo(0, 0); };

/** Enquanto isto está na tela, o gesto de voltar chama `fechar`. */
export function useVoltar(fechar: () => void) {
  const f = useRef(fechar);
  useEffect(() => { f.current = fechar; });
  useLayoutEffect(() => {
    const c = { aba, fechar: () => f.current() };
    camadas.push(c); acertar();
    return () => { camadas.splice(camadas.indexOf(c), 1); acertar(); };
  }, []);
}

/** Tela de dentro de uma aba, como um look ou uma mala: começa no alto e, ao sair, a lista volta para onde estava. */
export function useTela(fechar: () => void) {
  useVoltar(fechar);
  useLayoutEffect(() => {
    const dela = aba, lista = altura; // ainda é a altura da lista: o aviso de rolagem só chega no próximo quadro
    scrollTo(0, 0);
    return () => { if (dela === aba) requestAnimationFrame(() => scrollTo(0, lista)); else alturas[dela] = lista; };
  }, []);
}
