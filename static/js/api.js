// REST API Client injecting X-PMO-Role header

let currentRole = 'admin';

export function getRole() {
  return currentRole;
}

export function setRole(role) {
  currentRole = role === 'viewer' ? 'viewer' : 'admin';
}

async function handleResponse(res) {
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

function buildFilterQuery(filters) {
  const params = new URLSearchParams();
  if (filters.search && filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.fiscalYear && filters.fiscalYear !== 'ALL') {
    params.set('fiscalYear', filters.fiscalYear);
  }
  const multiKeys = [
    'sbu',
    'technology',
    'chargingType',
    'clientEngagementId',
    'status',
    'ragHealth',
  ];
  for (const key of multiKeys) {
    const vals = filters[key];
    if (Array.isArray(vals) && vals.length > 0) {
      params.set(key, vals.join(','));
    }
  }
  return params;
}

export const api = {
  getMeta: () =>
    fetch('/api/meta', { headers: { 'X-PMO-Role': currentRole } }).then(handleResponse),

  getEngagements: () =>
    fetch('/api/engagements', { headers: { 'X-PMO-Role': currentRole } }).then(handleResponse),

  createEngagement: (name) =>
    fetch('/api/engagements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PMO-Role': currentRole },
      body: JSON.stringify({ name }),
    }).then(handleResponse),

  getProjects: (filters = {}) => {
    const qs = buildFilterQuery(filters).toString();
    return fetch(`/api/projects${qs ? `?${qs}` : ''}`, {
      headers: { 'X-PMO-Role': currentRole },
    }).then(handleResponse);
  },

  createProject: (payload) =>
    fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PMO-Role': currentRole },
      body: JSON.stringify(payload),
    }).then(handleResponse),

  updateProject: (id, payload) =>
    fetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-PMO-Role': currentRole },
      body: JSON.stringify(payload),
    }).then(handleResponse),

  deleteProject: (id) =>
    fetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'X-PMO-Role': currentRole },
    }).then(handleResponse),

  downloadTemplate: async () => {
    const res = await fetch('/api/excel/template', {
      headers: { 'X-PMO-Role': currentRole },
    });
    if (!res.ok) await handleResponse(res);
    const blob = await res.blob();
    triggerDownload(blob, 'PMO_Gantt_Import_Template.xlsx');
  },

  importExcel: async (file, updateExisting) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('updateExisting', updateExisting ? 'true' : 'false');
    const res = await fetch('/api/excel/import', {
      method: 'POST',
      headers: { 'X-PMO-Role': currentRole },
      body: fd,
    });
    return handleResponse(res);
  },

  exportExcel: async (scope, filters = {}) => {
    const params = scope === 'all' ? new URLSearchParams() : buildFilterQuery(filters);
    params.set('scope', scope);
    const res = await fetch(`/api/excel/export?${params.toString()}`, {
      headers: { 'X-PMO-Role': currentRole },
    });
    if (!res.ok) await handleResponse(res);
    const blob = await res.blob();
    const filename =
      scope === 'all' ? 'PMO_Gantt_All_Projects.xlsx' : 'PMO_Gantt_Filtered_Projects.xlsx';
    triggerDownload(blob, filename);
  },
};

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
