let token = localStorage.getItem('tf_token') || '';
export const getToken = () => token;
export const setToken = t => { token = t || ''; t ? localStorage.setItem('tf_token', t) : localStorage.removeItem('tf_token'); };
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Request failed (${res.status})`); e.status = res.status; throw e; }
  return data;
}
