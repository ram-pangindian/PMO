// PMO Platform App Shell & Lightweight Hash-Based Module View Router

import { getRole, setRole } from './shared/api.js';
import { Icons } from './shared/icons.js';
import { projectsView } from './modules/projects/view.js';
import { ganttView } from './modules/gantt/view.js';
import { resourcesView } from './modules/resources/view.js';

const DEFAULT_ROUTE = 'projects';
const routeRegistry = new Map([
  [projectsView.id, projectsView],
  [ganttView.id, ganttView],
  [resourcesView.id, resourcesView],
]);

let activeRouteId = null;
let activeView = null;

/**
 * Register a pluggable module view implementing { id, mount(container, ctx), unmount(), onRoleChange?(role) }.
 */
export function registerRoute(routeId, view) {
  routeRegistry.set(routeId, view);
}

function parseHashLocation(hash) {
  const stripped = String(hash || '').replace(/^#\/?/, '');
  const qIdx = stripped.indexOf('?');
  const routePart = (qIdx >= 0 ? stripped.slice(0, qIdx) : stripped).trim().toLowerCase();
  const rawQuery = qIdx >= 0 ? stripped.slice(qIdx + 1) : '';
  const isKnown = Boolean(routePart && routeRegistry.has(routePart));
  const routeId = isKnown ? routePart : DEFAULT_ROUTE;
  const params = {};
  if (isKnown && rawQuery) {
    const sp = new URLSearchParams(rawQuery);
    for (const [k, v] of sp.entries()) params[k] = v;
  }
  return { routeId, params, rawQuery: isKnown ? rawQuery : '' };
}

const ROUTE_TITLES = {
  projects: 'PMO PROJECTS',
  gantt: 'PMO GANTT TRACKER',
  resources: 'PMO RESOURCES & UTILIZATION',
};

function updateNavActiveState(routeId) {
  document.querySelectorAll('.nav-rail .nav-item[data-route]').forEach((link) => {
    const isActive = link.dataset.route === routeId;
    link.classList.toggle('active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const titleEl = document.querySelector('.app-title');
  if (titleEl && ROUTE_TITLES[routeId]) {
    titleEl.textContent = ROUTE_TITLES[routeId];
  }
}

function updateHeaderRoleUI(role) {
  const isAdmin = role === 'admin';
  document.getElementById('role-icon').innerHTML = isAdmin ? Icons.shield() : Icons.eye();
  document.getElementById('role-badge-readonly').classList.toggle('hidden', isAdmin);
  const avatar = document.getElementById('user-avatar');
  avatar.textContent = isAdmin ? 'PM' : 'VE';
  avatar.title = isAdmin ? 'PMO Admin / Project Manager' : 'Viewer / Executive';
}

function mountRoute(routeId, params = {}) {
  const nextView = routeRegistry.get(routeId) || routeRegistry.get(DEFAULT_ROUTE);
  if (!nextView) return;
  const hasParams = Object.keys(params).length > 0;
  if (activeRouteId === nextView.id && activeView === nextView && !hasParams) return;

  if (activeView && typeof activeView.unmount === 'function') {
    activeView.unmount();
  }

  activeRouteId = nextView.id;
  activeView = nextView;
  updateNavActiveState(activeRouteId);

  const mainEl = document.getElementById('main-content');
  const ctx = {
    getRole,
    params,
    navigate: (targetRoute, targetParams = {}) => {
      const qs = new URLSearchParams(
        Object.entries(targetParams).filter(([, v]) => v !== undefined && v !== null && v !== '')
      ).toString();
      window.location.hash = qs ? `#/${targetRoute}?${qs}` : `#/${targetRoute}`;
    },
  };
  nextView.mount(mainEl, ctx);
}

function syncRouteWithHash() {
  const { routeId, params, rawQuery } = parseHashLocation(window.location.hash);
  const expectedHash = rawQuery ? `#/${routeId}?${rawQuery}` : `#/${routeId}`;
  if (window.location.hash !== expectedHash) {
    window.history.replaceState(null, '', expectedHash);
  }
  mountRoute(routeId, params);
}

function initShell() {
  document.getElementById('mobile-nav-toggle').innerHTML = Icons.menu();
  document.getElementById('nav-projects-link').innerHTML = `${Icons.projects()}<span class="nav-item-label">Projects</span>`;
  document.getElementById('nav-gantt-link').innerHTML = `${Icons.gantt()}<span class="nav-item-label">Project Gantt Tracker</span>`;
  document.getElementById('nav-resources-link').innerHTML = `${Icons.users(20)}<span class="nav-item-label">Resources &amp; Utilization</span>`;
  updateHeaderRoleUI(getRole());

  // Mobile navigation drawer
  const navRail = document.getElementById('nav-rail');
  const navBackdrop = document.getElementById('nav-backdrop');
  const navToggle = document.getElementById('mobile-nav-toggle');
  const closeNav = () => {
    navRail.classList.remove('open');
    navBackdrop.classList.add('hidden');
    navToggle.setAttribute('aria-expanded', 'false');
  };
  navToggle.addEventListener('click', () => {
    const open = !navRail.classList.contains('open');
    navRail.classList.toggle('open', open);
    navBackdrop.classList.toggle('hidden', !open);
    navToggle.setAttribute('aria-expanded', String(open));
  });
  navBackdrop.addEventListener('click', closeNav);
  navRail.querySelectorAll('.nav-item').forEach((link) => {
    link.addEventListener('click', closeNav);
  });

  // Global Header Role Switcher
  document.getElementById('role-select').addEventListener('change', (e) => {
    const nextRole = e.target.value;
    setRole(nextRole);
    updateHeaderRoleUI(getRole());
    activeView?.onRoleChange?.(getRole());
  });

  window.addEventListener('hashchange', syncRouteWithHash);
  syncRouteWithHash();
}

initShell();
