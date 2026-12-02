import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import TaskModal from '../components/TaskModal.jsx';
import { Avatar, ErrorBox, Modal, PRIORITY, STATUS, Spinner, fmtDate, isOverdue, fmtAgo, actionText } from '../components/bits.jsx';

const COLUMNS = ['todo', 'in_progress', 'review', 'done'];

function TaskCard({ task, onClick, onDragStart }) {
  const p = PRIORITY[task.priority] || PRIORITY.medium;
  return (
    <div draggable onDragStart={e => onDragStart(e, task)} onClick={onClick}
      className="card cursor-pointer p-3 transition hover:border-indigo-500/50 active:cursor-grabbing">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium leading-snug">{task.title}</span>
        <span className={`chip shrink-0 ${p.cls}`}>{p.label}</span>
      </div>
      {task.labels?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.map(l => <span key={l} className="chip bg-indigo-500/15 text-indigo-300">{l}</span>)}
        </div>
      )}
      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
        <span className={isOverdue(task) ? 'text-rose-400 font-medium' : ''}>
          {task.dueDate ? (isOverdue(task) ? 'Overdue · ' : '') + fmtDate(task.dueDate) : ''}
        </span>
        <span className="flex items-center gap-2">
          {task.comments > 0 && <span title="Comments">💬 {task.comments}</span>}
          {task.assignee && <Avatar name={task.assignee.name} size={5} />}
        </span>
      </div>
    </div>
  );
}

function Settings({ project, isOwner, onClose, onUpdated, onDeleted }) {
  const [form, setForm] = useState({ name: project.name, description: project.description || '', color: project.color });
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const save = async e => {
    e.preventDefault(); setError('');
    try { onUpdated(await api(`/api/projects/${project.id}`, { method: 'PUT', body: form })); }
    catch (err) { setError(err.message); }
  };
  const add = async e => {
    e.preventDefault(); setError('');
    try { onUpdated(await api(`/api/projects/${project.id}/members`, { method: 'POST', body: { email } })); setEmail(''); }
    catch (err) { setError(err.message); }
  };
  const remove = async uid => onUpdated(await api(`/api/projects/${project.id}/members/${uid}`, { method: 'DELETE' }));
  const del = async () => {
    if (!confirm(`Delete project "${project.name}" and all its tasks?`)) return;
    await api(`/api/projects/${project.id}`, { method: 'DELETE' }); onDeleted();
  };
  return (
    <Modal title="Project settings" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div><label className="label">Name</label><input className="input" value={form.name} disabled={!isOwner} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label">Description</label><textarea className="input" rows={2} value={form.description} disabled={!isOwner} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
        {isOwner && <button className="btn-primary w-full">Save</button>}
      </form>
      {isOwner && (
        <>
          <div className="mt-5 border-t border-slate-800 pt-4">
            <label className="label">Members</label>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2"><Avatar name={project.owner.name} size={6} />{project.owner.name}</span><span className="text-xs text-slate-500">owner</span></div>
              {project.members.map(m => (
                <div key={m.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2"><Avatar name={m.name} size={6} />{m.name}</span>
                  <button className="text-xs text-slate-500 hover:text-rose-400" onClick={() => remove(m.id)}>remove</button>
                </div>
              ))}
            </div>
            <form onSubmit={add} className="mt-3 flex gap-2">
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Add member by email" />
              <button className="btn-ghost shrink-0">Add</button>
            </form>
          </div>
          <button className="btn-danger mt-5 w-full" onClick={del}>Delete project</button>
        </>
      )}
      {error && <div className="mt-3 rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-sm text-rose-200">{error}</div>}
    </Modal>
  );
}

export default function Board() {
  const { id } = useParams();
  const { user } = useApp();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', assignee: '', priority: '' });
  const [openTask, setOpenTask] = useState(null);
  const [newIn, setNewIn] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [dragOver, setDragOver] = useState(null);
  const dragTask = useRef(null);

  const load = () => {
    setError('');
    Promise.all([api(`/api/projects/${id}`), api(`/api/projects/${id}/tasks`), api(`/api/projects/${id}/activity`)])
      .then(([p, t, a]) => { setProject(p); setTasks(t); setActivity(a); })
      .catch(e => setError(e.message));
  };
  useEffect(load, [id]);

  const people = useMemo(() => project ? [project.owner, ...project.members] : [], [project]);
  const isOwner = project && String(project.owner.id) === String(user.id);

  const shown = useMemo(() => {
    if (!tasks) return {};
    const q = filters.q.trim().toLowerCase();
    const match = t =>
      (!q || t.title.toLowerCase().includes(q) || (t.labels || []).some(l => l.toLowerCase().includes(q))) &&
      (!filters.assignee || String(t.assignee?.id) === filters.assignee) &&
      (!filters.priority || t.priority === filters.priority);
    const byCol = Object.fromEntries(COLUMNS.map(c => [c, []]));
    tasks.filter(match).forEach(t => (byCol[t.status] = byCol[t.status] || []).push(t));
    Object.values(byCol).forEach(list => list.sort((a, b) => a.order - b.order));
    return byCol;
  }, [tasks, filters]);

  const onDragStart = (e, task) => { dragTask.current = task; e.dataTransfer.effectAllowed = 'move'; };
  const onDrop = async (e, col, beforeTask) => {
    e.preventDefault(); setDragOver(null);
    const task = dragTask.current; dragTask.current = null;
    if (!task) return;
    const colTasks = (shown[col] || []).filter(t => t.id !== task.id);
    let order;
    if (beforeTask) {
      const i = colTasks.findIndex(t => t.id === beforeTask.id);
      const prev = colTasks[i - 1], next = colTasks[i];
      order = prev && next ? (prev.order + next.order) / 2 : next ? next.order - 1 : (prev ? prev.order + 1 : 1);
    } else order = colTasks.length ? colTasks[colTasks.length - 1].order + 1 : 1;
    if (task.status === col && !beforeTask) return;
    setTasks(ts => ts.map(t => t.id === task.id ? { ...t, status: col, order } : t));
    try {
      const saved = await api(`/api/tasks/${task.id}`, { method: 'PUT', body: { status: col, order } });
      setTasks(ts => ts.map(t => t.id === task.id ? saved : t));
      api(`/api/projects/${id}/activity`).then(setActivity);
    } catch { load(); }
  };

  const addTask = async col => {
    if (!newTitle.trim()) return;
    const t = await api(`/api/projects/${id}/tasks`, { method: 'POST', body: { title: newTitle.trim(), status: col } });
    setTasks(ts => [...ts, t]); setNewTitle(''); setNewIn(null);
    api(`/api/projects/${id}/activity`).then(setActivity);
  };

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!project || !tasks) return <Spinner />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-4 w-4 rounded-full shrink-0" style={{ background: project.color }} />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{project.name} <span className="ml-1 align-middle chip bg-slate-800 text-slate-400">{project.key}</span></h1>
            {project.description && <p className="truncate text-sm text-slate-400">{project.description}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1.5">{people.map(p => <Avatar key={p.id} name={p.name} size={7} />)}</div>
          <button className="btn-ghost" onClick={() => setShowActivity(s => !s)}>Activity</button>
          <button className="btn-ghost" onClick={() => setShowSettings(true)}>Settings</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Search title or label…" value={filters.q} onChange={e => setFilters({ ...filters, q: e.target.value })} />
        <select className="input w-auto" value={filters.assignee} onChange={e => setFilters({ ...filters, assignee: e.target.value })}>
          <option value="">All assignees</option>
          {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="input w-auto" value={filters.priority} onChange={e => setFilters({ ...filters, priority: e.target.value })}>
          <option value="">All priorities</option>
          {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      <div className="flex gap-6">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map(col => (
            <div key={col}
              onDragOver={e => { e.preventDefault(); setDragOver(col); }}
              onDragLeave={() => setDragOver(d => d === col ? null : d)}
              onDrop={e => onDrop(e, col)}
              className={`rounded-2xl border bg-slate-900/50 p-3 transition ${dragOver === col ? 'border-indigo-500/60' : 'border-slate-800'}`}>
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span className="h-2 w-2 rounded-full" style={{ background: STATUS[col].dot }} />{STATUS[col].label}
                </span>
                <span className="text-xs text-slate-500">{(shown[col] || []).length}</span>
              </div>
              <div className="space-y-2 min-h-[40px]">
                {(shown[col] || []).map(t => (
                  <div key={t.id} onDragOver={e => e.stopPropagation()} onDrop={e => { e.stopPropagation(); onDrop(e, col, t); }}>
                    <TaskCard task={t} onClick={() => setOpenTask(t)} onDragStart={onDragStart} />
                  </div>
                ))}
              </div>
              {newIn === col ? (
                <div className="mt-2">
                  <input autoFocus className="input" placeholder="Task title, Enter to add"
                    value={newTitle} onChange={e => setNewTitle(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addTask(col); if (e.key === 'Escape') { setNewIn(null); setNewTitle(''); } }}
                    onBlur={() => { if (!newTitle.trim()) setNewIn(null); }} />
                </div>
              ) : (
                <button className="mt-2 w-full rounded-xl border border-dashed border-slate-700 py-2 text-sm text-slate-500 transition hover:border-slate-500 hover:text-slate-300"
                  onClick={() => { setNewIn(col); setNewTitle(''); }}>+ Add task</button>
              )}
            </div>
          ))}
        </div>
        {showActivity && (
          <aside className="card hidden w-72 shrink-0 self-start p-3 lg:block">
            <h3 className="mb-2 text-sm font-semibold">Activity</h3>
            <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
              {activity.map(a => (
                <div key={a.id} className="flex items-start gap-2 text-sm">
                  <Avatar name={a.actor} size={5} />
                  <div className="min-w-0">
                    <div className="leading-snug"><span className="font-medium">{a.actor}</span> <span className="text-slate-400">{actionText(a)}</span></div>
                    <div className="text-xs text-slate-500">{fmtAgo(a.createdAt)}</div>
                  </div>
                </div>
              ))}
              {activity.length === 0 && <div className="text-sm text-slate-500">Nothing yet.</div>}
            </div>
          </aside>
        )}
      </div>

      {openTask && (
        <TaskModal task={openTask} people={people} onClose={() => setOpenTask(null)}
          onSaved={saved => { setTasks(ts => ts.map(t => t.id === saved.id ? saved : t)); setOpenTask(null); api(`/api/projects/${id}/activity`).then(setActivity); }}
          onDeleted={tid => { setTasks(ts => ts.filter(t => t.id !== tid)); setOpenTask(null); }} />
      )}
      {showSettings && (
        <Settings project={project} isOwner={isOwner} onClose={() => setShowSettings(false)}
          onUpdated={p => { setProject(p); }}
          onDeleted={() => navigate('/')} />
      )}
    </div>
  );
}
