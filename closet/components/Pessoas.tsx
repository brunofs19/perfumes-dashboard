'use client';
import { useState } from 'react';
import type { Pessoa } from '@/lib/tipos';
import { Icone } from './icones';
import { BotaoFoto, Confirmar, Folha, api, msg, prepararFoto, urlFoto, useCloset } from './ui';

export default function Pessoas({ onFechar }: { onFechar: () => void }) {
  const { dados, mudar } = useCloset();
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState('');
  const fazer = async (k: string, f: () => Promise<Pessoa>) => {
    setIndo(k); setErro('');
    try {
      const p = await f();
      mudar((d) => ({ ...d, pessoas: d.pessoas.some((x) => x.id === p.id) ? d.pessoas.map((x) => (x.id === p.id ? p : x)) : (!d.eu || p.nome === d.eu) ? [...d.pessoas, p] : d.pessoas, cabePessoa: !d.eu }));
      return true;
    } catch (e) { setErro(msg(e)); return false; } finally { setIndo(''); }
  };
  return (
    <Folha titulo="Pessoas e avatares" onFechar={onFechar}>
      <p>O avatar é a foto em que o app veste os looks. Use uma foto de corpo inteiro, de frente, de roupa justa e com boa luz. Só fotos de adultos que usam este closet.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="pessoas">
        {dados.pessoas.map((p) => (
          <section key={p.id}>
            <div className="avatar">{p.avatar ? <img src={urlFoto(p, p.avatar)} alt={`Avatar de ${p.nome}`} /> : <i>Sem avatar</i>}</div>
            <h3>{p.nome}</h3>
            <BotaoFoto id={`avatar-${p.id}`} disabled={!!indo} onFotos={([f]) => fazer(p.id, async () => {
              const form = new FormData(); form.append('foto', await prepararFoto(f), 'avatar.jpg');
              return api(`/api/pessoas/${p.id}`, { method: 'PUT', form });
            })}><Icone nome="camera" />{indo === p.id ? 'Enviando…' : p.avatar ? 'Trocar foto' : 'Enviar foto'}</BotaoFoto>
            {p.avatar && <Confirmar certeza="Remover mesmo?" disabled={!!indo} onSim={() => fazer(p.id, () => api(`/api/pessoas/${p.id}`, { method: 'DELETE' }))}>Remover foto</Confirmar>}
          </section>
        ))}
      </div>
      {dados.cabePessoa && <form className="linha" onSubmit={async (e) => { e.preventDefault(); if (await fazer('nova', () => api('/api/pessoas', { json: { nome } }))) setNome(''); }}>
        <label htmlFor="pessoa-nome" className="cresce">Adicionar pessoa<input id="pessoa-nome" value={nome} maxLength={60} placeholder="Nome" onChange={(e) => setNome(e.target.value)} /></label>
        <button disabled={!!indo || !nome.trim()}>Adicionar</button>
      </form>}
      <div><button type="button" className="leve" disabled={!!indo} onClick={async () => { setIndo('sair'); try { await api('/api/entrar', { method: 'DELETE' }); location.href = '/entrar'; } catch (e) { setErro(msg(e)); setIndo(''); } }}>{dados.eu ? `Sair do closet de ${dados.eu}` : 'Sair do closet'}</button></div>
    </Folha>
  );
}
