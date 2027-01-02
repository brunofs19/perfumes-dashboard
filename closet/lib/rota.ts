import { NextResponse } from 'next/server';
import { APIResponseError } from '@notionhq/client';

/** O erro numa frase que a pessoa entende; o detalhe fica no log. */
export function fraseDoErro(e: unknown): string {
  console.error(e);
  if (APIResponseError.isAPIResponseError(e)) {
    return e.code === 'unauthorized' ? 'O token do Notion não é válido.'
      : e.code === 'object_not_found' ? 'O Notion não achou a tabela ou a peça. Confira se a integração tem acesso às tabelas do Closet.'
      : e.code === 'rate_limited' ? 'O Notion pediu uma pausa. Tente de novo em instantes.'
      : 'O Notion recusou a operação. Tente de novo.';
  }
  if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) return 'Demorou demais para responder. Tente de novo.';
  return e instanceof Error ? e.message : 'Algo deu errado.';
}
export async function rota(f: () => Promise<Response>): Promise<Response> {
  try {
    return await f();
  } catch (e) {
    return NextResponse.json({ erro: fraseDoErro(e) }, { status: 500 });
  }
}
export const ruim = (erro: string, status = 400) => NextResponse.json({ erro }, { status });
