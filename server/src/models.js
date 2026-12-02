const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const opts = { timestamps: true };

exports.User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, opts));

exports.Project = model('Project', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  key: { type: String, required: true, uppercase: true, trim: true, maxlength: 6 },
  description: { type: String, default: '', maxlength: 500 },
  color: { type: String, default: '#6366f1', maxlength: 9 },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  archived: { type: Boolean, default: false },
}, opts));

const STATUSES = ['todo', 'in_progress', 'review', 'done'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
exports.STATUSES = STATUSES;
exports.PRIORITIES = PRIORITIES;

exports.Task = model('Task', new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, default: '', maxlength: 4000 },
  status: { type: String, enum: STATUSES, default: 'todo' },
  priority: { type: String, enum: PRIORITIES, default: 'medium' },
  labels: [{ type: String, trim: true, maxlength: 24 }],
  dueDate: { type: Date },
  assignee: { type: Schema.Types.ObjectId, ref: 'User' },
  order: { type: Number, default: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, opts));

exports.Comment = model('Comment', new Schema({
  task: { type: Schema.Types.ObjectId, ref: 'Task', required: true },
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  body: { type: String, required: true, trim: true, maxlength: 1000 },
}, opts));

exports.Activity = model('Activity', new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, maxlength: 60 },
  meta: { type: Schema.Types.Mixed },
}, { timestamps: { createdAt: true, updatedAt: false } }));
