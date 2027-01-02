import { NextResponse } from 'next/server';
import { acesso } from '@/lib/acesso';
import { dataValida, ids, relacaoNotion, selectNotion, texto, textoNotion, tituloNotion } from '@/lib/campos';
import { lerImagem, paraWebp } from '@/lib/imagem';
import { FONTE, enviarFoto, lerRemessa, marcarLavanderia, notion } from '@/lib/notion';
import { rota, ruim } from '@/lib/rota';

export const maxDuration = 120;
export const POST = (req: Request) => rota(async () => {
  const fd = await req.formData();
  const d = JSON.parse(String(fd.get('dados') ?? '{}'));
  const pecas = ids(d.pecas);
  const avulsas = (Array.isArray(d.avulsas) ? d.avulsas : []).map((a: unknown) => texto(a, 120).replace(/\s+/g, ' ')).filter(Boolean).slice(0, 60);
  if (!pecas.length && !avulsas.length) return ruim('Nenhuma peça para enviar.');
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const previsao = dataValida(d.previsao);
  const arquivos = [];
  for (const f of fd.getAll('foto').slice(0, 6)) {
    const b = await lerImagem(f);
    if (b) arquivos.push((await enviarFoto(await paraWebp(b, 1800, 82), 'lavanderia')).files[0]);
  }
  const pg = await notion.pages.create({
    parent: { type: 'data_source_id', data_source_id: FONTE.lavanderia },
    properties: {
      Nome: tituloNotion(texto(d.nome, 120) || `Lavanderia ${hoje.split('-').reverse().join('/')}`), 'Situação': selectNotion('Na lavanderia'),
      'Enviado em': { date: { start: hoje } }, 'Previsão': { date: previsao ? { start: previsao } : null },
      'Peças': relacaoNotion(pecas), 'Não cadastradas': textoNotion(avulsas.join('\n')), Fotos: { files: arquivos },
    } as any,
  });
  const atualizadas = await marcarLavanderia(pecas, true, previsao);
  return NextResponse.json({ remessa: await lerRemessa(pg), pecas: (await acesso()).ver(atualizadas) }, { status: 201 });
});
