// Resources Module API Client (Jira Tempo CSV Actuals & Utilization)

import { apiFetch } from '../../shared/api.js';

export function fetchResourcesDashboard(filters = {}) {
  const qs = new URLSearchParams();
  if (filters.fiscalYear && filters.fiscalYear !== 'all') qs.set('fiscalYear', filters.fiscalYear);
  if (filters.startDate) qs.set('startDate', filters.startDate);
  if (filters.endDate) qs.set('endDate', filters.endDate);
  if (filters.projectKey && filters.projectKey !== 'all') qs.set('projectKey', filters.projectKey);
  if (filters.issueType && filters.issueType !== 'all') qs.set('issueType', filters.issueType);
  if (filters.search) qs.set('search', filters.search);
  if (filters.epicLink) qs.set('epicLink', filters.epicLink);
  if (filters.includeLeavers) qs.set('includeLeavers', 'true');
  const query = qs.toString();
  return apiFetch(`/api/resources/dashboard${query ? `?${query}` : ''}`);
}

export function importResourcesCsv(file) {
  const form = new FormData();
  form.append('file', file);
  return apiFetch('/api/resources/import', {
    method: 'POST',
    body: form,
  });
}

export function fetchImportBatches() {
  return apiFetch('/api/resources/imports');
}

export function deleteImportBatch(batchId) {
  return apiFetch(`/api/resources/imports/${encodeURIComponent(batchId)}`, {
    method: 'DELETE',
  });
}

export function clearAllWorklogs() {
  return apiFetch('/api/resources/worklogs', {
    method: 'DELETE',
  });
}
