import { escapeHtml } from './gantt.js';
import { Icons } from './icons.js';

const MAX_TOASTERS = 3;
const DEFAULT_DURATION_MS = 5000;

function normalizeVariant(v) {
  if (v === 'success' || v === 'warning' || v === 'error' || v === 'info') return v;
  return 'info';
}

/**
 * Renders a full-width Message-Only Banner Alert (Pattern #3 in Roles/UIUX/components/alerts.md:
 * no heading, no circular status badge).
 */
export function renderBannerAlert({ variant = 'info', message, dismissible = false }) {
  const v = normalizeVariant(variant);
  const roleAttr =
    v === 'error' || v === 'warning'
      ? 'role="alert" aria-live="assertive"'
      : 'role="status" aria-live="polite"';

  return `
    <div class="ds-alert ds-alert-banner ds-alert-${v}" ${roleAttr}>
      <div class="ds-alert-body">${escapeHtml(message)}</div>
      ${
        dismissible
          ? `<button type="button" class="ds-alert-dismiss" aria-label="Dismiss alert">${Icons.dismiss()}</button>`
          : ''
      }
    </div>`;
}

/**
 * Displays a Timed Top-Right Message-Only Toaster Alert (Pattern #3 in alerts.md:
 * no heading, no circular badge) with hover/focus timer pause and instant dismiss.
 */
export function showToasterAlert(variantOrOpts, maybeMessage) {
  const opts =
    typeof variantOrOpts === 'string'
      ? { variant: variantOrOpts, message: maybeMessage }
      : variantOrOpts || {};

  const v = normalizeVariant(opts.variant);
  const message = opts.message || '';
  const durationMs = opts.durationMs ?? DEFAULT_DURATION_MS;

  const container = document.getElementById('toast-container');
  if (!container) return;

  while (container.children.length >= MAX_TOASTERS) {
    const oldest = container.lastElementChild;
    if (oldest) oldest.remove();
  }

  const el = document.createElement('div');
  el.className = `ds-alert ds-alert-toaster ds-alert-${v}`;
  const isUrgent = v === 'error' || v === 'warning';
  el.setAttribute('role', isUrgent ? 'alert' : 'status');
  el.setAttribute('aria-live', isUrgent ? 'assertive' : 'polite');
  el.innerHTML = `
    <div class="ds-alert-body">${escapeHtml(message)}</div>
    <button type="button" class="ds-alert-dismiss" aria-label="Dismiss alert">${Icons.dismiss()}</button>`;

  let remainingMs = durationMs;
  let startedAt = Date.now();
  let timerId = null;
  let isHovered = false;
  let isFocused = false;

  const dismiss = () => {
    if (timerId) clearTimeout(timerId);
    el.remove();
  };

  const pauseTimer = () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
      remainingMs = Math.max(0, remainingMs - (Date.now() - startedAt));
    }
  };

  const resumeTimer = () => {
    if (isHovered || isFocused || timerId || remainingMs <= 0) return;
    startedAt = Date.now();
    timerId = setTimeout(dismiss, remainingMs);
  };

  el.querySelector('.ds-alert-dismiss').addEventListener('click', dismiss);
  el.addEventListener('mouseenter', () => {
    isHovered = true;
    pauseTimer();
  });
  el.addEventListener('mouseleave', () => {
    isHovered = false;
    resumeTimer();
  });
  el.addEventListener('focusin', () => {
    isFocused = true;
    pauseTimer();
  });
  el.addEventListener('focusout', (e) => {
    if (!el.contains(e.relatedTarget)) {
      isFocused = false;
      resumeTimer();
    }
  });

  container.prepend(el);
  startedAt = Date.now();
  timerId = setTimeout(dismiss, remainingMs);
}
