// Domain-agnostic REST API Client injecting X-PMO-Role header

let currentRole = 'admin';

export function getRole() {
  return currentRole;
}

export function setRole(role) {
  currentRole = role === 'viewer' ? 'viewer' : 'admin';
}

export async function handleResponse(res) {
  if (res.status === 204) return null;
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code || 'ERROR';
    err.errors = data?.errors || null;
    throw err;
  }
  return data;
}

export async function apiFetch(url, options = {}) {
  const headers = {
    'X-PMO-Role': currentRole,
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  return handleResponse(res);
}

export async function downloadBlob(url, filename, options = {}) {
  const headers = {
    'X-PMO-Role': currentRole,
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) await handleResponse(res);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
