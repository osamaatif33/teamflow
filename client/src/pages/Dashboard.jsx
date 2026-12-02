import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, ErrorBox, Modal, Spinner, fmtAgo, actionText } from '../components/bits.jsx';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#a855f7'];

function NewProject({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', key: '', description: '', color: COLORS[0] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setError('');
    if (!form.name.trim()) return setError('Project name is required');
    if (!/^[A-Za-z]{2,6}$/.test(form.key)) return setError('Key must be 2-6 letters');
    setBusy(true);
    try { onCreated(await api('/api/projects', { method: 'POST', body: form })); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Modal title="New project" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Name</label>
          <input className="input" autoFocus value={form.name} placeholder="e.g. Website Redesign"
            onChange={e => setForm({ ...form, name: e.target.value, key: form.key || e.target.value.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() })} /></div>
        <div><label className="label">Key (2-6 letters)</label>
          <input className="input" value={form.key} onChange={e => setForm({ ...form, key: e.target.value.toUpperCase() })} placeholder="WEB" /></div>
        <div><label className="label">Description (optional)</label>
          <textarea className="input" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
        <div><label className="label">Color</label>
          <div className="flex gap-2">{COLORS.map(c => (
            <button type="button" key={c} onClick={() => setForm({ ...form, color: c })}
              className={`h-8 w-8 rounded-full transition ${form.color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : ''}`} style={{ background: c }} />))}
          </div></div>
        {error && <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-sm text-rose-200">{error}</div>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button>
      </form>
    </Modal>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="card p-4">
      <div className={`text-2xl font-bold ${accent || ''}`}>{value}</div>
      <div className="text-xs text-slate-400 mt-1">{label}</div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [projects, setProjects] = useState(null);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');
  const [showNew, setShowNew] = useState(false);

  const load = () => {
    setError('');
    Promise.all([api('/api/stats'), api('/api/projects'), api('/api/activity')])
      .then(([s, p, a]) => { setStats(s); setProjects(p); setActivity(a); })
      .catch(e => setError(e.message));
  };
  useEffect(load, []);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!stats || !projects) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Dashboard</h1><p className="text-sm text-slate-400">Your work at a glance</p></div>
        <button className="btn-primary" onClick={() => setShowNew(true)}>+ New project</button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="My open tasks" value={stats.myOpen} />
        <Stat label="Due this week" value={stats.dueSoon} accent="text-amber-300" />
        <Stat label="Overdue" value={stats.overdue} accent={stats.overdue ? 'text-rose-400' : ''} />
        <Stat label="Total tasks" value={stats.tasks} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">Projects</h2>
          {projects.length === 0 ? (
            <div className="card p-10 text-center text-slate-400">No projects yet. Create your first one.</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {projects.map(p => {
                const st = stats.perProject.find(x => String(x.id) === String(p.id)) || { total: 0, done: 0 };
                const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
                return (
                  <Link key={p.id} to={`/p/${p.id}`} className="card p-4 transition hover:border-slate-600">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-3 w-3 rounded-full shrink-0" style={{ background: p.color }} />
                        <span className="font-semibold truncate">{p.name}</span>
                      </div>
                      <span className="chip bg-slate-800 text-slate-400">{p.key}</span>
                    </div>
                    {p.description && <p className="mt-2 text-sm text-slate-400 line-clamp-2">{p.description}</p>}
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-slate-400 mb-1"><span>{st.done}/{st.total} done</span><span>{pct}%</span></div>
                      <div className="h-1.5 rounded-full bg-slate-800"><div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: p.color }} /></div>
                    </div>
                    <div className="mt-3 flex items-center gap-1">
                      <Avatar name={p.owner.name} size={6} />
                      {p.members.map(m => <Avatar key={m.id} name={m.name} size={6} />)}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">Recent activity</h2>
          <div className="card divide-y divide-slate-800">
            {activity.length === 0 && <div className="p-4 text-sm text-slate-400">Nothing yet.</div>}
            {activity.map(a => (
              <div key={a.id} className="flex items-start gap-3 p-3 text-sm">
                <Avatar name={a.actor} size={6} />
                <div className="min-w-0">
                  <div><span className="font-medium">{a.actor}</span> <span className="text-slate-400">{actionText(a)}</span></div>
                  <div className="text-xs text-slate-500">{a.project && <span style={{ color: a.project.color }}>{a.project.name} · </span>}{fmtAgo(a.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {showNew && <NewProject onClose={() => setShowNew(false)} onCreated={p => { setShowNew(false); setProjects([p, ...projects]); }} />}
    </div>
  );
}
