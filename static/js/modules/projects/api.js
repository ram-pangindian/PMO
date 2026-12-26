// Projects, Engagements, Meta & Excel API client

import { apiFetch, downloadBlob } from '../../shared/api.js';

function buildFilterQuery(filters = {}) {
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

export const projectsApi = {
  getMeta: () => apiFetch('/api/meta'),

  getEngagements: () => apiFetch('/api/engagements'),

  createEngagement: (name) =>
    apiFetch('/api/engagements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),

  getProjects: (filters = {}) => {
    const qs = buildFilterQuery(filters).toString();
    return apiFetch(`/api/projects${qs ? `?${qs}` : ''}`);
  },

  getProject: (id) => apiFetch(`/api/projects/${encodeURIComponent(id)}`),

  createProject: (payload) =>
    apiFetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateProject: (id, payload) =>
    apiFetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteProject: (id) =>
    apiFetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  reopenProject: (id) =>
    apiFetch(`/api/projects/${encodeURIComponent(id)}/reopen`, {
      method: 'POST',
    }),

  getStatusHistory: (id) =>
    apiFetch(`/api/projects/${encodeURIComponent(id)}/status-history`),

  downloadTemplate: () =>
    downloadBlob('/api/projects/excel/template', 'PMO_Gantt_Import_Template.xlsx'),

  importExcel: (file, updateExisting) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('updateExisting', updateExisting ? 'true' : 'false');
    return apiFetch('/api/projects/excel/import', {
      method: 'POST',
      body: fd,
    });
  },

  exportExcel: (scope, filters = {}, options = {}) => {
    let params;
    if (scope === 'all') {
      params = new URLSearchParams();
    } else if (options?.projectId) {
      params = new URLSearchParams({ projectId: options.projectId });
    } else {
      params = buildFilterQuery(filters);
    }
    params.set('scope', scope);
    const filename =
      scope === 'all' ? 'PMO_Gantt_All_Projects.xlsx' : 'PMO_Gantt_Filtered_Projects.xlsx';
    return downloadBlob(`/api/projects/excel/export?${params.toString()}`, filename);
  },
};
