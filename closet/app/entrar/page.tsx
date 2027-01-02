'use client';
import { useState } from 'react';

export default function Entrar() {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  return (
    <main className="portas fechadas entrar">
      <i aria-hidden="true" /><i aria-hidden="true" />
      <form className="placa" onSubmit={async (e) => {
        e.preventDefault(); setIndo(true); setErro('');
        try {
          const r = await fetch('/api/entrar', { method: 'POST', body: JSON.stringify({ senha }) });
          if (r.ok) { location.href = '/'; return; }
          setErro((await r.json()).erro);
        } catch { setErro('Sem conexão. Tente de novo.'); }
        setIndo(false);
      }}>
        <h1>Closet</h1>
        <p>Roupas, looks, malas e lavanderia.</p>
        <label htmlFor="senha">Senha da casa</label>
        <input id="senha" type="password" autoComplete="current-password" autoFocus value={senha} onChange={(e) => setSenha(e.target.value)} />
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="cheio" disabled={indo || !senha}>{indo ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
