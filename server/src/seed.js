const bcrypt = require('bcryptjs');
const { User, Project, Task, Comment, Activity } = require('./models');

async function seed(force) {
  const demoEmail = (process.env.DEMO_EMAIL || 'demo@teamflow.app').toLowerCase();
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@teamflow.app').toLowerCase();
  if (force) { await Task.deleteMany(); await Comment.deleteMany(); await Activity.deleteMany(); await Project.deleteMany(); await User.deleteMany(); }

  let demo = await User.findOne({ email: demoEmail });
  if (!demo) demo = await User.create({ name: 'Demo User', email: demoEmail, role: 'user', passwordHash: await bcrypt.hash(process.env.DEMO_PASSWORD || 'demo1234', 10) });
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) admin = await User.create({ name: 'Admin', email: adminEmail, role: 'admin', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10) });
  let sara = await User.findOne({ email: 'sara@teamflow.app' });
  if (!sara) sara = await User.create({ name: 'Sara Adel', email: 'sara@teamflow.app', role: 'user', passwordHash: await bcrypt.hash('sara1234', 10) });
  let omar = await User.findOne({ email: 'omar@teamflow.app' });
  if (!omar) omar = await User.create({ name: 'Omar Khaled', email: 'omar@teamflow.app', role: 'user', passwordHash: await bcrypt.hash('omar1234', 10) });

  if (await Project.countDocuments()) return;

  const day = 864e5, now = Date.now();
  const web = await Project.create({ name: 'Website Redesign', key: 'WEB', color: '#6366f1', owner: demo._id, members: [sara._id, omar._id],
    description: 'Redesign the company marketing site: new look, faster pages, and a clearer signup flow.' });
  const app_ = await Project.create({ name: 'Mobile App MVP', key: 'APP', color: '#0ea5e9', owner: demo._id, members: [sara._id],
    description: 'First working version of the mobile app: auth, home feed, and profile.' });

  const T = (project, title, status, extra = {}) => ({ project, title, status, createdBy: demo._id, priority: 'medium', labels: [], order: 0, ...extra });
  const tasks = [
    T(web._id, 'Audit current pages and list what stays', 'done', { labels: ['research'], priority: 'high', order: 1, assignee: demo._id }),
    T(web._id, 'Collect brand assets (logo, colors, fonts)', 'done', { labels: ['design'], order: 2, assignee: sara._id }),
    T(web._id, 'Wireframe the new home page', 'review', { labels: ['design'], priority: 'high', order: 1, assignee: sara._id, dueDate: new Date(now - 2 * day) }),
    T(web._id, 'Write copy for the pricing section', 'review', { labels: ['content'], order: 2, assignee: demo._id, dueDate: new Date(now + 1 * day) }),
    T(web._id, 'Build the new landing page in React', 'in_progress', { labels: ['frontend'], priority: 'urgent', order: 1, assignee: demo._id, dueDate: new Date(now + 3 * day), description: 'Hero, features, pricing and footer sections. Reuse the existing Tailwind theme.' }),
    T(web._id, 'Set up the contact form API endpoint', 'in_progress', { labels: ['backend'], order: 2, assignee: omar._id, dueDate: new Date(now + 4 * day) }),
    T(web._id, 'Compress and replace hero images', 'todo', { labels: ['performance'], priority: 'low', order: 1, assignee: sara._id }),
    T(web._id, 'Add SEO meta tags and sitemap', 'todo', { labels: ['seo'], order: 2, dueDate: new Date(now + 6 * day) }),
    T(web._id, 'Cross-browser test (Chrome, Safari, mobile)', 'todo', { labels: ['qa'], priority: 'high', order: 3, assignee: omar._id, dueDate: new Date(now + 8 * day) }),
    T(web._id, 'Deploy to production and monitor', 'todo', { labels: ['devops'], priority: 'high', order: 4, dueDate: new Date(now + 10 * day) }),
    T(app_._id, 'Sketch onboarding screens', 'done', { labels: ['design'], order: 1, assignee: sara._id }),
    T(app_._id, 'Build login and register screens', 'in_progress', { labels: ['frontend'], priority: 'high', order: 1, assignee: demo._id, dueDate: new Date(now + 2 * day) }),
    T(app_._id, 'JWT auth API with refresh tokens', 'in_progress', { labels: ['backend'], priority: 'urgent', order: 2, assignee: demo._id }),
    T(app_._id, 'Home feed with pull-to-refresh', 'todo', { labels: ['frontend'], order: 1, assignee: sara._id }),
    T(app_._id, 'Profile page with avatar upload', 'todo', { labels: ['frontend'], priority: 'low', order: 2 }),
    T(app_._id, 'Internal beta with 10 testers', 'todo', { labels: ['qa'], order: 3, dueDate: new Date(now + 14 * day) }),
  ];
  const created = await Task.insertMany(tasks);
  const t1 = created[4];
  await Comment.insertMany([
    { task: t1._id, author: sara._id, body: 'Hero section looks great. Can we try the darker variant for the pricing cards?' },
    { task: t1._id, author: demo._id, body: 'Good call, I will push a branch with both variants and we pick tomorrow.' },
  ]);
  await Activity.insertMany([
    { project: web._id, actor: demo._id, action: 'project.created', meta: { name: web.name } },
    { project: web._id, actor: sara._id, action: 'task.moved', meta: { title: 'Wireframe the new home page', to: 'review' } },
    { project: web._id, actor: demo._id, action: 'task.created', meta: { title: 'Build the new landing page in React' } },
    { project: app_._id, actor: demo._id, action: 'project.created', meta: { name: app_.name } },
    { project: app_._id, actor: demo._id, action: 'task.created', meta: { title: 'JWT auth API with refresh tokens' } },
  ]);
  console.log('Seeded demo data. Demo login:', demoEmail, '/', process.env.DEMO_PASSWORD || 'demo1234');
}
module.exports = { seed };
