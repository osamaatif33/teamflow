import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Avatar, Modal, PRIORITY, STATUS, fmtAgo } from './bits.jsx';

export default function TaskModal({ task, people, onClose, onSaved, onDeleted }) {
  const [form, setForm] = useState({
    title: task.title, description: task.description || '', status: task.status,
    priority: task.priority, labels: (task.labels || []).join(', '),
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
    assignee: task.assignee ? String(task.assignee.id) : '',
  });
  const [comments, setComments] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadComments = () => api(`/api/tasks/${task.id}/comments`).then(setComments).catch(() => setComments([]));
  useEffect(() => { loadComments(); }, [task.id]);

  const save = async e => {
    e.preventDefault(); setError('');
    if (!form.title.trim()) return setError('Title is required');
    setBusy(true);
    try {
      const saved = await api(`/api/tasks/${task.id}`, { method: 'PUT', body: {
        title: form.title, description: form.description, status: form.status, priority: form.priority,
        labels: form.labels.split(',').map(s => s.trim()).filter(Boolean),
        dueDate: form.dueDate || null, assignee: form.assignee || null,
      }});
      onSaved(saved);
    } catch (err) { setError(err.message); setBusy(false); }
  };
  const addComment = async e => {
    e.preventDefault();
    if (!draft.trim()) return;
    const c = await api(`/api/tasks/${task.id}/comments`, { method: 'POST', body: { body: draft } });
    setComments([...(comments || []), c]); setDraft('');
    onSaved({ ...task, comments: (task.comments || 0) + 1 });
  };
  const delComment = async id => { await api(`/api/comments/${id}`, { method: 'DELETE' }); setComments(comments.filter(c => c.id !== id)); };
  const delTask = async () => {
    if (!confirm('Delete this task and its comments?')) return;
    await api(`/api/tasks/${task.id}`, { method: 'DELETE' }); onDeleted(task.id);
  };

  return (
    <Modal title="Task details" onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <input className="input text-base font-medium" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Task title" />
        <textarea className="input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description (optional)" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><label className="label">Status</label>
            <select className="input" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select></div>
          <div><label className="label">Priority</label>
            <select className="input" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
              {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select></div>
          <div><label className="label">Due date</label>
            <input className="input" type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} /></div>
          <div><label className="label">Assignee</label>
            <select className="input" value={form.assignee} onChange={e => setForm({ ...form, assignee: e.target.value })}>
              <option value="">Unassigned</option>
              {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></div>
        </div>
        <div><label className="label">Labels (comma separated)</label>
          <input className="input" value={form.labels} onChange={e => setForm({ ...form, labels: e.target.value })} placeholder="frontend, urgent" /></div>
        {error && <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-sm text-rose-200">{error}</div>}
        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          <button type="button" className="btn-danger" onClick={delTask}>Delete</button>
        </div>
      </form>
      <div className="mt-6 border-t border-slate-800 pt-4">
        <h3 className="mb-3 text-sm font-semibold">Comments</h3>
        <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
          {comments === null && <div className="text-sm text-slate-500">Loading…</div>}
          {comments && comments.length === 0 && <div className="text-sm text-slate-500">No comments yet.</div>}
          {(comments || []).map(c => (
            <div key={c.id} className="flex gap-2">
              <Avatar name={c.author.name} size={6} />
              <div className="min-w-0 flex-1 rounded-xl bg-slate-800/60 px-3 py-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">{c.author.name}</span>
                  <span className="flex items-center gap-2">{fmtAgo(c.createdAt)}
                    {c.mine && <button onClick={() => delComment(c.id)} className="text-slate-500 hover:text-rose-400">delete</button>}
                  </span>
                </div>
                <p className="mt-0.5 text-sm whitespace-pre-wrap break-words">{c.body}</p>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={addComment} className="mt-3 flex gap-2">
          <input className="input" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a comment…" />
          <button className="btn-ghost shrink-0">Send</button>
        </form>
      </div>
    </Modal>
  );
}
