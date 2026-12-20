const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// Customer and admin sessions use DIFFERENT storage keys, so logging into one
// never overwrites the other and both can be open in separate tabs at once.
export const TOKEN_KEYS = { user: 'ecom_user_token', admin: 'ecom_admin_token' };

export async function api(path, { method = 'GET', body, as, params, raw } = {}) {
  const headers = {};
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  if (as) {
    const token = localStorage.getItem(TOKEN_KEYS[as]);
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let url = `${BASE}/api${path}`;
  if (params) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== false));
    if ([...qs].length) url += `?${qs}`;
  }
  const res = await fetch(url, { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
  if (raw) return res;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && as) {
      localStorage.removeItem(TOKEN_KEYS[as]);
      window.dispatchEvent(new Event(`auth:${as}:expired`));
    }
    const err = new Error(data.message || 'Something went wrong');
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

/** Downloads a protected PDF (needs the auth header, so a plain link will not work). */
export async function downloadFile(path, filename, as) {
  const res = await api(path, { as, raw: true });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || 'Download failed');
  }
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const formatMoney = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const formatDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const imageUrl = (u) => (u && u.startsWith('/uploads') ? `${BASE}${u}` : u || 'https://placehold.co/600x700?text=No+Image');
