# TeamFlow — Project & Task Management (Demo)

A complete full-stack web app for planning projects and tracking tasks: JWT auth, project workspaces with members, a drag-and-drop kanban board, comments, activity feed, filters, and a stats dashboard.

> **This is a demonstration project**, built to show a complete MERN-style website (React + Tailwind CSS frontend, Node.js + Express REST API, MongoDB). It is not a client product. The hosted demo uses a temporary in-memory MongoDB, so **data resets when the server restarts**.

## Live demo

https://teamflow-rn81.onrender.com (free hosting — first load may take ~30-60s while it wakes up)

Demo account: `demo@teamflow.app` / `demo1234` — or register your own.

## Stack

- **Frontend:** React 19, Tailwind CSS 4, React Router, Vite. Fully responsive (mobile, tablet, desktop).
- **Backend:** Node.js, Express 5, REST API with JWT auth (bcrypt password hashing).
- **Database:** MongoDB via Mongoose. Set `MONGO_URI` for a real database; without it the app runs on a throwaway in-memory MongoDB (demo mode).

## Features

- Register / log in (JWT, bcrypt; roles are server-assigned, never taken from the request)
- Projects with owner + members (add members by email), color and key
- Kanban board: drag tasks between To Do / In Progress / Review / Done, drop to reorder
- Tasks: title, description, status, priority, labels, due date, assignee
- Comments on tasks (delete your own)
- Per-project activity feed and a global dashboard (open tasks, due this week, overdue, per-project progress)
- Search and filters (text, assignee, priority)
- Server-side validation on every write, consistent JSON errors, 401/403/404 handling

## Run locally

```bash
# backend (serves the API and, when built, the frontend)
cd server && npm install && npm start     # http://localhost:4000

# frontend dev server (proxies /api to :4000)
cd client && npm install && npm run dev   # http://localhost:5173
```

To build the frontend into the backend for a single-process deploy: `cd client && npm run build`, then start the server.

Seed/reset demo data: `RESEED=1 npm run seed` (from `server/`).

Environment: `MONGO_URI` (optional), `JWT_SECRET` (required in production), `PORT`, `DEMO_EMAIL`, `DEMO_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

## Deploy

`render.yaml` is a Render blueprint: one free Node web service that builds the client, installs the server, and runs it. New > Blueprint on Render, pick this repo, done.

## Project structure

```
client/          React + Tailwind frontend (Vite)
  src/pages/     Auth, Dashboard, Board
  src/components/ TaskModal, shared UI bits
server/
  src/index.js   Express app: auth, projects, tasks, comments, activity, stats
  src/models.js  Mongoose models
  src/seed.js    Demo data
render.yaml      Render blueprint
```
