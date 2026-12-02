import React from 'react';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#14b8a6'];
export const colorFor = (name = '') => COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

export function Avatar({ name = '?', size = 7 }) {
  const initials = name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
  return (
    <span title={name} className={`inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0`}
      style={{ background: colorFor(name), width: size * 4, height: size * 4, fontSize: size * 1.6 }}>{initials}</span>
  );
}

export const PRIORITY = {
  low: { label: 'Low', cls: 'bg-slate-700/60 text-slate-300' },
  medium: { label: 'Medium', cls: 'bg-sky-500/20 text-sky-300' },
  high: { label: 'High', cls: 'bg-amber-500/20 text-amber-300' },
  urgent: { label: 'Urgent', cls: 'bg-rose-500/20 text-rose-300' },
};
export const STATUS = {
  todo: { label: 'To Do', dot: '#94a3b8' },
  in_progress: { label: 'In Progress', dot: '#38bdf8' },
  review: { label: 'Review', dot: '#fbbf24' },
  done: { label: 'Done', dot: '#34d399' },
};

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-sm p-4" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`card w-full ${wide ? 'max-w-2xl' : 'max-w-md'} my-10 p-5 shadow-2xl`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl leading-none px-2" aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="flex items-center justify-center gap-3 py-16 text-slate-400"><span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-indigo-400" />{label}</div>;
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="card border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200 flex items-center justify-between gap-3">
      <span>{error}</span>
      {onRetry && <button className="btn-ghost shrink-0" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Logo({ compact }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500 text-white font-bold">TF</span>
      {!compact && <span className="text-lg font-bold tracking-tight">TeamFlow</span>}
    </div>
  );
}

export const fmtDate = d => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null;
export const isOverdue = t => t.dueDate && t.status !== 'done' && new Date(t.dueDate) < new Date(new Date().toDateString());
export const fmtAgo = d => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
export const ACTION_TEXT = {
  'project.created': 'created the project', 'project.updated': 'updated the project',
  'member.added': m => `added ${m?.name || 'a member'}`, 'member.removed': 'removed a member',
  'task.created': m => `created task "${m?.title || ''}"`, 'task.updated': m => `updated "${m?.title || ''}"`,
  'task.moved': m => `moved "${m?.title || ''}" to ${STATUS[m?.to]?.label || m?.to}`,
  'task.deleted': m => `deleted "${m?.title || ''}"`, 'comment.added': m => `commented on "${m?.title || ''}"`,
};
export const actionText = a => { const f = ACTION_TEXT[a.action]; return typeof f === 'function' ? f(a.meta) : f || a.action; };
