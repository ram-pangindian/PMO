// Shared domain-agnostic UI formatting and badge utilities

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function statusBadgeClass(status) {
  switch (status) {
    case 'In Progress':
      return 'badge-info';
    case 'Completed':
      return 'badge-success';
    case 'At Risk':
    case 'On Hold':
      return 'badge-warning';
    case 'Delayed':
      return 'badge-error';
    case 'Cancelled':
      return 'badge-cancelled';
    default:
      return 'badge-default';
  }
}

export function ragBadgeHtml(rag) {
  const cls = rag === 'Green' ? 'badge-success' : rag === 'Amber' ? 'badge-warning' : 'badge-error';
  const dot = rag === 'Green' ? 'rag-dot-green' : rag === 'Amber' ? 'rag-dot-amber' : 'rag-dot-red';
  return `<span class="subtle-label ${cls}"><span class="rag-dot ${dot}" aria-hidden="true"></span>${escapeHtml(rag)}</span>`;
}
