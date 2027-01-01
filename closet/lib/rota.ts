import { NextResponse } from 'next/server';
import { APIResponseError } from '@notionhq/client';

/** Erros viram uma frase que a pessoa entende; o detalhe fica no log. */
export async function rota(f: () => Promise<Response>): Promise<Response> {
  try {
    return await f();
  } catch (e) {
    console.error(e);
    let erro = e instanceof Error ? e.message : 'Algo deu errado.';
    if (APIResponseError.isAPIResponseError(e)) {
      erro = e.code === 'unauthorized' ? 'O token do Notion não é válido.'
        : e.code === 'object_not_found' ? 'O Notion não achou a tabela ou a peça. Confira se a integração tem acesso às tabelas do Closet.'
        : e.code === 'rate_limited' ? 'O Notion pediu uma pausa. Tente de novo em instantes.'
        : 'O Notion recusou a operação. Tente de novo.';
    } else if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      erro = 'Demorou demais para responder. Tente de novo.';
    }
    return NextResponse.json({ erro }, { status: 500 });
  }
}
export const ruim = (erro: string, status = 400) => NextResponse.json({ erro }, { status });
