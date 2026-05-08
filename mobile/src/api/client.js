import { getItem, setItem, removeItem } from './storage';

const BASE_URL = 'http://192.168.68.66:8000/api';

async function getTokens() {
  const access = await getItem('access_token');
  const refresh = await getItem('refresh_token');
  return { access, refresh };
}

async function refreshAccessToken(refreshToken) {
  const res = await fetch(`${BASE_URL}/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: refreshToken }),
  });
  if (!res.ok) throw new Error('refresh_failed');
  const data = await res.json();
  await setItem('access_token', data.access);
  return data.access;
}

async function request(method, path, body = null, isFormData = false) {
  const { access, refresh } = await getTokens();
  const headers = {};
  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (access) headers['Authorization'] = `Bearer ${access}`;

  let res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  if (res.status === 401 && refresh) {
    try {
      const newAccess = await refreshAccessToken(refresh);
      headers['Authorization'] = `Bearer ${newAccess}`;
      res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
      });
    } catch {
      await removeItem('access_token');
      await removeItem('refresh_token');
      throw new Error('session_expired');
    }
  }

  const contentType = res.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  const data = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const err = new Error(data?.detail || data?.message || `Erreur ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

const api = {
  get: (path) => request('GET', path),
  post: (path, body, isFormData) => request('POST', path, body, isFormData),
  patch: (path, body) => request('PATCH', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};

export default api;
