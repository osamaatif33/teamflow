import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, Link } from 'react-router-dom';
import { api, setToken, getToken } from './api.js';
import AuthPage from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Board from './pages/Board.jsx';
import { Logo, Avatar } from './components/bits.jsx';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

function Shell({ children }) {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link to="/"><Logo /></Link>
          <div className="relative">
            <button onClick={() => setOpen(o => !o)} className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-slate-800">
              <Avatar name={user.name} />
              <span className="hidden sm:block text-sm font-medium">{user.name}</span>
            </button>
            {open && (
              <div className="absolute right-0 mt-2 w-48 card p-2 shadow-xl" onMouseLeave={() => setOpen(false)}>
                <div className="px-3 py-2"><div className="text-sm font-medium">{user.name}</div><div className="text-xs text-slate-400">{user.email}</div></div>
                <button className="btn-ghost w-full justify-start" onClick={logout}>Log out</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(!!getToken());
  const navigate = useNavigate();

  useEffect(() => {
    if (!getToken()) return;
    api('/api/me').then(setUser).catch(() => setToken('')).finally(() => setBooting(false));
  }, []);

  const login = useCallback((tok, u) => { setToken(tok); setUser(u); navigate('/'); }, [navigate]);
  const logout = useCallback(() => { setToken(''); setUser(null); navigate('/login'); }, [navigate]);

  if (booting) return <div className="flex min-h-screen items-center justify-center"><Logo /></div>;
  return (
    <Ctx.Provider value={{ user, login, logout }}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <AuthPage />} />
        <Route path="/" element={user ? <Shell><Dashboard /></Shell> : <Navigate to="/login" />} />
        <Route path="/p/:id" element={user ? <Shell><Board /></Shell> : <Navigate to="/login" />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Ctx.Provider>
  );
}
