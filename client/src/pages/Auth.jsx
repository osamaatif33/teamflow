import React, { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Logo } from '../components/bits.jsx';

export default function AuthPage() {
  const { login } = useApp();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault(); setError('');
    if (mode === 'register' && !form.name.trim()) return setError('Please enter your name');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) return setError('Please enter a valid email');
    if (form.password.length < 6) return setError('Password must be at least 6 characters');
    setBusy(true);
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: form });
      login(data.token, data.user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const demo = async () => {
    setBusy(true); setError('');
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { email: 'demo@teamflow.app', password: 'demo1234' } });
      login(data.token, data.user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(60%_50%_at_50%_0%,rgba(99,102,241,0.15),transparent)] p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Logo />
          <p className="text-sm text-slate-400">Plan projects, track tasks, and ship work together.</p>
        </div>
        <div className="card p-6">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-800 p-1 text-sm">
            {['login', 'register'].map(m => (
              <button key={m} onClick={() => { setMode(m); setError(''); }}
                className={`rounded-lg py-2 font-medium capitalize transition ${mode === m ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'}`}>
                {m === 'login' ? 'Log in' : 'Register'}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && (
              <div><label className="label">Name</label>
                <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your name" /></div>
            )}
            <div><label className="label">Email</label>
              <input className="input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></div>
            <div><label className="label">Password</label>
              <input className="input" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" /></div>
            {error && <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-sm text-rose-200">{error}</div>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
          </form>
          <div className="my-4 flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-slate-800" />or<span className="h-px flex-1 bg-slate-800" /></div>
          <button className="btn-ghost w-full" onClick={demo} disabled={busy}>Explore the demo account</button>
          <p className="mt-3 text-center text-xs text-slate-500">Demo data resets when the server restarts.</p>
        </div>
      </div>
    </div>
  );
}
