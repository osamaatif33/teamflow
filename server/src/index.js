require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const { User, Project, Task, Comment, Activity, STATUSES, PRIORITIES } = require('./models');
const { seed } = require('./seed');

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const app = express();
app.use(cors()); app.use(express.json({ limit: '200kb' }));

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const sign = u => jwt.sign({ id: u._id, role: u.role }, SECRET, { expiresIn: '7d' });
const pub = u => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const auth = wrap(async (req, res, next) => {
  const h = req.headers.authorization || '';
  try {
    const t = jwt.verify(h.replace('Bearer ', ''), SECRET);
    req.user = await User.findById(t.id); if (!req.user) throw 0; next();
  } catch { res.status(401).json({ error: 'Please log in' }); }
});
const bad = (res, msg) => res.status(400).json({ error: msg });
const validId = v => /^[a-f0-9]{24}$/i.test(String(v || ''));

// ---------- Auth ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !String(name).trim()) return bad(res, 'Name is required');
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad(res, 'A valid email is required');
  if (!password || password.length < 6) return bad(res, 'Password must be at least 6 characters');
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ error: 'Email already registered' });
  const u = await User.create({ name: String(name).trim(), email, passwordHash: await bcrypt.hash(password, 10), role: 'user' }); // role is never taken from the request
  res.status(201).json({ token: sign(u), user: pub(u) });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.passwordHash))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u), user: pub(u) });
}));
app.get('/api/me', auth, (req, res) => res.json(pub(req.user)));
app.get('/api/meta', (req, res) => res.json({ statuses: STATUSES, priorities: PRIORITIES }));

// ---------- Project access ----------
const memberOf = (p, u) => String(p.owner) === String(u._id) || p.members.some(m => String(m) === String(u._id)) || u.role === 'admin';
const loadProject = wrap(async (req, res, next) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Project not found' });
  const p = await Project.findById(req.params.id);
  if (!p) return res.status(404).json({ error: 'Project not found' });
  if (!memberOf(p, req.user)) return res.status(403).json({ error: 'You are not a member of this project' });
  req.project = p; next();
});
const act = (project, actor, action, meta) => Activity.create({ project, actor, action, meta }).catch(() => {});
const taskOut = t => ({ id: t._id, project: t.project, title: t.title, description: t.description, status: t.status,
  priority: t.priority, labels: t.labels, dueDate: t.dueDate, order: t.order,
  assignee: t.assignee ? { id: t.assignee._id, name: t.assignee.name } : null,
  createdBy: t.createdBy ? { id: t.createdBy._id || t.createdBy, name: t.createdBy.name } : null,
  createdAt: t.createdAt, updatedAt: t.updatedAt });
const projectOut = p => ({ id: p._id, name: p.name, key: p.key, description: p.description, color: p.color,
  owner: p.owner && p.owner.name ? { id: p.owner._id, name: p.owner.name } : p.owner,
  members: (p.members || []).map(m => m.name ? { id: m._id, name: m.name } : m), archived: p.archived, createdAt: p.createdAt });

// ---------- Projects ----------
app.get('/api/projects', auth, wrap(async (req, res) => {
  const uid = req.user._id;
  const ps = await Project.find({ $or: [{ owner: uid }, { members: uid }], archived: { $ne: true } })
    .populate('owner members', 'name').sort('-updatedAt');
  res.json(ps.map(projectOut));
}));
app.post('/api/projects', auth, wrap(async (req, res) => {
  const { name, key, description = '', color } = req.body || {};
  if (!name || !String(name).trim()) return bad(res, 'Project name is required');
  if (!key || !/^[A-Za-z]{2,6}$/.test(key)) return bad(res, 'Project key must be 2-6 letters (e.g. WEB)');
  const p = await Project.create({ name: String(name).trim(), key, description: String(description).slice(0, 500),
    color: /^#[0-9a-fA-F]{6}$/.test(color || '') ? color : '#6366f1', owner: req.user._id, members: [] });
  await act(p._id, req.user._id, 'project.created', { name: p.name });
  const full = await Project.findById(p._id).populate('owner members', 'name');
  res.status(201).json(projectOut(full));
}));
app.get('/api/projects/:id', auth, loadProject, wrap(async (req, res) => {
  const p = await Project.findById(req.project._id).populate('owner members', 'name');
  res.json(projectOut(p));
}));
app.put('/api/projects/:id', auth, loadProject, wrap(async (req, res) => {
  const p = req.project;
  if (String(p.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'Only the project owner can edit it' });
  const { name, description, color, archived } = req.body || {};
  if (name != null) { if (!String(name).trim()) return bad(res, 'Name cannot be empty'); p.name = String(name).trim().slice(0, 80); }
  if (description != null) p.description = String(description).slice(0, 500);
  if (color != null && /^#[0-9a-fA-F]{6}$/.test(color)) p.color = color;
  if (archived != null) p.archived = !!archived;
  await p.save();
  await act(p._id, req.user._id, 'project.updated', { name: p.name });
  const full = await Project.findById(p._id).populate('owner members', 'name');
  res.json(projectOut(full));
}));
app.delete('/api/projects/:id', auth, loadProject, wrap(async (req, res) => {
  const p = req.project;
  if (String(p.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'Only the project owner can delete it' });
  const tasks = await Task.find({ project: p._id }).select('_id');
  await Comment.deleteMany({ task: { $in: tasks.map(t => t._id) } });
  await Task.deleteMany({ project: p._id });
  await Activity.deleteMany({ project: p._id });
  await p.deleteOne();
  res.json({ ok: true });
}));
app.post('/api/projects/:id/members', auth, loadProject, wrap(async (req, res) => {
  const p = req.project;
  if (String(p.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'Only the project owner can add members' });
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u) return res.status(404).json({ error: 'No registered user with that email' });
  if (String(u._id) === String(p.owner) || p.members.some(m => String(m) === String(u._id))) return bad(res, 'Already a member');
  p.members.push(u._id); await p.save();
  await act(p._id, req.user._id, 'member.added', { name: u.name });
  const full = await Project.findById(p._id).populate('owner members', 'name');
  res.json(projectOut(full));
}));
app.delete('/api/projects/:id/members/:uid', auth, loadProject, wrap(async (req, res) => {
  const p = req.project;
  if (String(p.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'Only the project owner can remove members' });
  p.members = p.members.filter(m => String(m) !== req.params.uid); await p.save();
  await act(p._id, req.user._id, 'member.removed', {});
  const full = await Project.findById(p._id).populate('owner members', 'name');
  res.json(projectOut(full));
}));

// ---------- Tasks ----------
const taskProject = wrap(async (req, res, next) => {
  if (!validId(req.params.taskId)) return res.status(404).json({ error: 'Task not found' });
  const t = await Task.findById(req.params.taskId);
  if (!t) return res.status(404).json({ error: 'Task not found' });
  const p = await Project.findById(t.project);
  if (!p || !memberOf(p, req.user)) return res.status(403).json({ error: 'You are not a member of this project' });
  req.task = t; req.project = p; next();
});
app.get('/api/projects/:id/tasks', auth, loadProject, wrap(async (req, res) => {
  const { status, q, assignee, priority } = req.query;
  const filter = { project: req.project._id };
  if (status && STATUSES.includes(status)) filter.status = status;
  if (priority && PRIORITIES.includes(priority)) filter.priority = priority;
  if (assignee && validId(assignee)) filter.assignee = assignee;
  if (q && String(q).trim()) filter.$or = [
    { title: { $regex: String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    { labels: { $regex: String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
  ];
  const ts = await Task.find(filter).populate('assignee createdBy', 'name').sort('status order createdAt');
  const counts = await Comment.aggregate([{ $match: { task: { $in: ts.map(t => t._id) } } }, { $group: { _id: '$task', n: { $sum: 1 } } }]);
  const cmap = Object.fromEntries(counts.map(c => [String(c._id), c.n]));
  res.json(ts.map(t => ({ ...taskOut(t), comments: cmap[String(t._id)] || 0 })));
}));
const cleanTask = body => {
  const out = {};
  if (body.title != null) { if (!String(body.title).trim()) throw { status: 400, message: 'Title is required' }; out.title = String(body.title).trim().slice(0, 140); }
  if (body.description != null) out.description = String(body.description).slice(0, 4000);
  if (body.status != null) { if (!STATUSES.includes(body.status)) throw { status: 400, message: 'Invalid status' }; out.status = body.status; }
  if (body.priority != null) { if (!PRIORITIES.includes(body.priority)) throw { status: 400, message: 'Invalid priority' }; out.priority = body.priority; }
  if (body.labels != null) {
    if (!Array.isArray(body.labels) || body.labels.length > 8) throw { status: 400, message: 'Labels must be a list of up to 8' };
    out.labels = body.labels.map(l => String(l).trim().slice(0, 24)).filter(Boolean);
  }
  if (body.dueDate !== undefined) {
    if (body.dueDate === null || body.dueDate === '') out.dueDate = undefined;
    else { const d = new Date(body.dueDate); if (isNaN(d)) throw { status: 400, message: 'Invalid due date' }; out.dueDate = d; }
  }
  if (body.assignee !== undefined) out.assignee = body.assignee && validId(body.assignee) ? body.assignee : null;
  if (body.order != null && isFinite(Number(body.order))) out.order = Number(body.order);
  return out;
};
app.post('/api/projects/:id/tasks', auth, loadProject, wrap(async (req, res) => {
  const data = cleanTask(req.body || {});
  if (!data.title) return bad(res, 'Title is required');
  if (data.assignee) {
    const p = req.project;
    if (String(p.owner) !== String(data.assignee) && !p.members.some(m => String(m) === String(data.assignee)))
      return bad(res, 'Assignee must be a project member');
  }
  const max = await Task.findOne({ project: req.project._id, status: data.status || 'todo' }).sort('-order').select('order');
  const t = await Task.create({ ...data, project: req.project._id, order: data.order != null ? data.order : (max ? max.order + 1 : 1), createdBy: req.user._id });
  await act(req.project._id, req.user._id, 'task.created', { title: t.title, status: t.status });
  const full = await Task.findById(t._id).populate('assignee createdBy', 'name');
  res.status(201).json({ ...taskOut(full), comments: 0 });
}));
app.put('/api/tasks/:taskId', auth, taskProject, wrap(async (req, res) => {
  const data = cleanTask(req.body || {});
  const t = req.task;
  const moved = data.status && data.status !== t.status;
  Object.assign(t, data);
  await t.save();
  if (moved) await act(req.project._id, req.user._id, 'task.moved', { title: t.title, to: t.status });
  else await act(req.project._id, req.user._id, 'task.updated', { title: t.title });
  const full = await Task.findById(t._id).populate('assignee createdBy', 'name');
  const n = await Comment.countDocuments({ task: t._id });
  res.json({ ...taskOut(full), comments: n });
}));
app.delete('/api/tasks/:taskId', auth, taskProject, wrap(async (req, res) => {
  await Comment.deleteMany({ task: req.task._id });
  await act(req.project._id, req.user._id, 'task.deleted', { title: req.task.title });
  await req.task.deleteOne();
  res.json({ ok: true });
}));

// ---------- Comments ----------
app.get('/api/tasks/:taskId/comments', auth, taskProject, wrap(async (req, res) => {
  const cs = await Comment.find({ task: req.task._id }).populate('author', 'name').sort('createdAt');
  res.json(cs.map(c => ({ id: c._id, body: c.body, author: { id: c.author._id, name: c.author.name }, createdAt: c.createdAt, mine: String(c.author._id) === String(req.user._id) })));
}));
app.post('/api/tasks/:taskId/comments', auth, taskProject, wrap(async (req, res) => {
  const body = String((req.body || {}).body || '').trim();
  if (!body) return bad(res, 'Comment cannot be empty');
  const c = await Comment.create({ task: req.task._id, author: req.user._id, body: body.slice(0, 1000) });
  await act(req.project._id, req.user._id, 'comment.added', { title: req.task.title });
  res.status(201).json({ id: c._id, body: c.body, author: { id: req.user._id, name: req.user.name }, createdAt: c.createdAt, mine: true });
}));
app.delete('/api/comments/:cid', auth, wrap(async (req, res) => {
  const c = await Comment.findById(req.params.cid);
  if (!c) return res.status(404).json({ error: 'Comment not found' });
  if (String(c.author) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'You can only delete your own comments' });
  await c.deleteOne(); res.json({ ok: true });
}));

// ---------- Activity & stats ----------
app.get('/api/projects/:id/activity', auth, loadProject, wrap(async (req, res) => {
  const as = await Activity.find({ project: req.project._id }).populate('actor', 'name').sort('-createdAt').limit(40);
  res.json(as.map(a => ({ id: a._id, action: a.action, meta: a.meta, actor: a.actor ? a.actor.name : 'Someone', createdAt: a.createdAt })));
}));
app.get('/api/activity', auth, wrap(async (req, res) => {
  const uid = req.user._id;
  const ps = await Project.find({ $or: [{ owner: uid }, { members: uid }] }).select('_id name key color');
  const pmap = Object.fromEntries(ps.map(p => [String(p._id), p]));
  const as = await Activity.find({ project: { $in: ps.map(p => p._id) } }).populate('actor', 'name').sort('-createdAt').limit(20);
  res.json(as.map(a => ({ id: a._id, action: a.action, meta: a.meta, actor: a.actor ? a.actor.name : 'Someone', createdAt: a.createdAt,
    project: pmap[String(a.project)] ? { id: pmap[String(a.project)]._id, name: pmap[String(a.project)].name, color: pmap[String(a.project)].color } : null })));
}));
app.get('/api/stats', auth, wrap(async (req, res) => {
  const uid = req.user._id;
  const ps = await Project.find({ $or: [{ owner: uid }, { members: uid }], archived: { $ne: true } }).select('_id name key color');
  const ids = ps.map(p => p._id);
  const now = new Date(); const week = new Date(now.getTime() + 7 * 864e5);
  const [byStatus, mine, dueSoon, overdue, perProject] = await Promise.all([
    Task.aggregate([{ $match: { project: { $in: ids } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Task.countDocuments({ project: { $in: ids }, assignee: uid, status: { $ne: 'done' } }),
    Task.countDocuments({ project: { $in: ids }, status: { $ne: 'done' }, dueDate: { $gte: now, $lte: week } }),
    Task.countDocuments({ project: { $in: ids }, status: { $ne: 'done' }, dueDate: { $lt: now } }),
    Task.aggregate([{ $match: { project: { $in: ids } } }, { $group: { _id: { p: '$project', s: '$status' }, n: { $sum: 1 } } }]),
  ]);
  const statusMap = Object.fromEntries(byStatus.map(r => [r._id, r.n]));
  const pp = {};
  perProject.forEach(r => { const k = String(r._id.p); pp[k] = pp[k] || { total: 0, done: 0 }; pp[k].total += r.n; if (r._id.s === 'done') pp[k].done = r.n; });
  res.json({ projects: ps.length, tasks: byStatus.reduce((a, r) => a + r.n, 0), byStatus: statusMap,
    myOpen: mine, dueSoon, overdue,
    perProject: ps.map(p => ({ id: p._id, name: p.name, color: p.color, total: (pp[String(p._id)] || {}).total || 0, done: (pp[String(p._id)] || {}).done || 0 })) });
}));

// ---------- Static client ----------
const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html'))); }
app.use((err, req, res, next) => { console.error(err.message || err); res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' }); });

async function connect() {
  let uri = process.env.MONGO_URI;
  if (!uri) { // no MongoDB configured: use a throwaway in-memory one for demos
    const { MongoMemoryServer } = require('mongodb-memory-server');
    uri = (await MongoMemoryServer.create()).getUri() + 'teamflow';
    console.log('MONGO_URI not set: using a temporary in-memory MongoDB (data is lost on restart)');
  }
  await mongoose.connect(uri);
}
if (require.main === module) {
  connect().then(() => seed(process.argv.includes('--reseed') || process.env.RESEED === '1'))
    .then(() => app.listen(process.env.PORT || 4000, () => console.log('API on', process.env.PORT || 4000)))
    .catch(e => { console.error(e); process.exit(1); });
}
module.exports = { app, connect, seed };
