import { api, setRole } from './api.js';
import { buildDynamicFyOptions } from './fiscalYear.js';
import { escapeHtml, renderGantt } from './gantt.js';
import { Icons } from './icons.js';
import {
  openDeleteConfirmDialog,
  openExcelImportModal,
  openProjectDrawer,
} from './modals.js';

const state = {
  meta: null,
  engagements: [],
  projects: [],
  totalCount: 0,
  loading: true,
  role: 'admin',
  currentFiscalYear: 'FY27',
  filters: {
    search: '',
    fiscalYear: 'FY27',
    sbu: [],
    technology: [],
    chargingType: [],
    clientEngagementId: [],
    status: [],
    ragHealth: [],
  },
  groupBy: 'none',
  zoom: 'quarter',
  expandedProjects: new Set(),
  collapsedGroups: new Set(),
};

let openPopoverKey = null;
let searchTimer = null;

function showToast(type, message) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'success' ? 'status' : 'alert');
  const icon =
    type === 'error' ? Icons.error() : type === 'warning' ? Icons.warning() : Icons.info();
  el.innerHTML = `<span style="flex-shrink:0;">${icon}</span><span style="flex:1;">${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

function hydrateStaticIcons() {
  document.getElementById('mobile-nav-toggle').innerHTML = Icons.menu();
  document.getElementById('nav-gantt-link').innerHTML = Icons.gantt();
  document.getElementById('search-icon').innerHTML = Icons.search();
  document.getElementById('search-clear').innerHTML = Icons.dismiss();
  document.getElementById('btn-export-trigger').innerHTML =
    `${Icons.download()} Export Excel ${Icons.chevronDown()}`;
  document.getElementById('btn-import-excel').innerHTML = `${Icons.upload()} Import Excel`;
  document.getElementById('btn-new-project').innerHTML = `${Icons.add()} New Project`;
  document.getElementById('group-icon').innerHTML = Icons.group();
  document.getElementById('btn-reset-filters').innerHTML = `${Icons.reset()} Reset`;
}

function updateRoleUI() {
  const isAdmin = state.role === 'admin';
  document.getElementById('role-icon').innerHTML = isAdmin ? Icons.shield() : Icons.eye();
  document.getElementById('role-badge-readonly').classList.toggle('hidden', isAdmin);
  const avatar = document.getElementById('user-avatar');
  avatar.textContent = isAdmin ? 'PM' : 'VE';
  avatar.title = isAdmin ? 'PMO Admin / Project Manager' : 'Viewer / Executive';

  document.getElementById('btn-import-excel').classList.toggle('hidden', !isAdmin);
  document.getElementById('btn-new-project').classList.toggle('hidden', !isAdmin);
}

function isAtDefaultFilters() {
  const f = state.filters;
  return (
    !f.search.trim() &&
    f.fiscalYear === state.currentFiscalYear &&
    f.sbu.length === 0 &&
    f.technology.length === 0 &&
    f.chargingType.length === 0 &&
    f.clientEngagementId.length === 0 &&
    f.status.length === 0 &&
    f.ragHealth.length === 0 &&
    state.groupBy === 'none'
  );
}

function updateResetAndExportCounts() {
  document.getElementById('btn-reset-filters').disabled = isAtDefaultFilters();
  document.getElementById('export-filtered-count').textContent =
    `${state.projects.length} matching project(s)`;
  document.getElementById('export-all-count').textContent =
    `${state.totalCount} total project(s)`;
}

function renderFySelect() {
  const sel = document.getElementById('fy-select');
  const options = buildDynamicFyOptions(state.currentFiscalYear, state.projects);
  sel.innerHTML =
    options
      .map(
        (o) =>
          `<option value="${o.value}" ${o.value === state.filters.fiscalYear ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
      )
      .join('') +
    `<option value="ALL" ${state.filters.fiscalYear === 'ALL' ? 'selected' : ''}>All Fiscal Years</option>`;
}

function renderMultiFilters() {
  if (!state.meta) return;
  const defs = [
    { key: 'sbu', label: 'SBU', options: state.meta.sbus.map((v) => ({ value: v, label: v })) },
    {
      key: 'technology',
      label: 'Technology',
      options: state.meta.technologies.map((v) => ({ value: v, label: v })),
    },
    {
      key: 'chargingType',
      label: 'Charging Type',
      options: state.meta.chargingTypes.map((v) => ({ value: v, label: v })),
    },
    {
      key: 'clientEngagementId',
      label: 'Client Engagement',
      searchable: true,
      options: state.engagements.map((e) => ({ value: e.id, label: e.name })),
    },
    {
      key: 'status',
      label: 'Status',
      options: state.meta.statuses.map((v) => ({ value: v, label: v })),
    },
    {
      key: 'ragHealth',
      label: 'RAG Health',
      options: state.meta.ragHealths.map((v) => ({ value: v, label: v })),
    },
  ];

  for (const def of defs) {
    const wrap = document.querySelector(`.multi-filter-wrap[data-filter="${def.key}"]`);
    if (!wrap) continue;
    const selected = state.filters[def.key];
    const isOpen = openPopoverKey === def.key;

    wrap.innerHTML = `
      <button type="button" class="filter-trigger ${selected.length ? 'has-active' : ''}" aria-haspopup="true" aria-expanded="${isOpen}">
        <span>${escapeHtml(def.label)}${selected.length ? ` (${selected.length})` : ''}</span>
        ${Icons.chevronDown()}
      </button>
      <div class="dropdown-popover ${isOpen ? '' : 'hidden'}">
        ${def.searchable ? '<input type="text" class="filter-search-input" placeholder="Search engagements..." />' : ''}
        <div class="filter-options-list">
          ${
            def.options.length
              ? def.options
                  .map(
                    (o) => `
                  <label class="filter-option" data-label="${escapeHtml(o.label.toLowerCase())}">
                    <input type="checkbox" value="${escapeHtml(o.value)}" ${selected.includes(o.value) ? 'checked' : ''} />
                    <span>${escapeHtml(o.label)}</span>
                  </label>`
                  )
                  .join('')
              : '<div style="padding:8px 12px;color:var(--color-text-muted);font-size:12px;">No options yet</div>'
          }
        </div>
      </div>`;

    wrap.querySelector('.filter-trigger').addEventListener('click', (e) => {
      e.stopPropagation();
      openPopoverKey = openPopoverKey === def.key ? null : def.key;
      renderMultiFilters();
    });

    wrap.querySelector('.dropdown-popover').addEventListener('click', (e) => e.stopPropagation());

    const searchInput = wrap.querySelector('.filter-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        wrap.querySelectorAll('.filter-option').forEach((opt) => {
          opt.classList.toggle('hidden', q && !opt.dataset.label.includes(q));
        });
      });
    }

    wrap.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const val = cb.value;
        const arr = state.filters[def.key];
        if (cb.checked && !arr.includes(val)) arr.push(val);
        else if (!cb.checked) state.filters[def.key] = arr.filter((x) => x !== val);
        renderMultiFilters();
        loadProjects();
      });
    });
  }
}

function renderWorkspace() {
  updateResetAndExportCounts();
  const container = document.getElementById('gantt-scroll-wrapper');
  renderGantt(container, state, {
    onNewProject: () => openCreateModal(),
    onImportExcel: () => openImportModal(),
    onResetFilters: () => resetAllFilters(),
    onToggleGroup: (key) => {
      if (state.collapsedGroups.has(key)) state.collapsedGroups.delete(key);
      else state.collapsedGroups.add(key);
      renderWorkspace();
    },
    onToggleProject: (id) => {
      if (state.expandedProjects.has(id)) state.expandedProjects.delete(id);
      else state.expandedProjects.add(id);
      renderWorkspace();
    },
    onOpenProject: (id) => {
      const proj = state.projects.find((p) => p.id === id);
      if (!proj) return;
      openProjectDrawer({
        project: proj,
        mode: state.role === 'admin' ? 'edit' : 'readonly',
        meta: state.meta,
        engagements: state.engagements,
        onSaved: refreshAll,
        onDeleted: refreshAll,
        onToast: showToast,
      });
    },
    onDeleteProject: (id) => {
      const proj = state.projects.find((p) => p.id === id);
      if (!proj) return;
      openDeleteConfirmDialog(proj, async () => {
        await api.deleteProject(proj.id);
        showToast('success', `Project ${proj.projectCode} was permanently deleted.`);
        await refreshAll();
      });
    },
  });
}

async function loadProjects() {
  state.loading = true;
  renderWorkspace();
  try {
    const res = await api.getProjects(state.filters);
    state.projects = res.projects || [];
    state.totalCount = res.totalCount ?? state.projects.length;
    renderFySelect();
  } catch (err) {
    showToast('error', err.message || 'Failed to load projects.');
  } finally {
    state.loading = false;
    renderWorkspace();
  }
}

async function refreshAll() {
  try {
    state.engagements = await api.getEngagements();
    renderMultiFilters();
  } catch {
    // non-fatal
  }
  await loadProjects();
}

function resetAllFilters() {
  state.filters = {
    search: '',
    fiscalYear: state.currentFiscalYear,
    sbu: [],
    technology: [],
    chargingType: [],
    clientEngagementId: [],
    status: [],
    ragHealth: [],
  };
  state.groupBy = 'none';
  document.getElementById('search-input').value = '';
  document.getElementById('search-clear').classList.add('hidden');
  document.getElementById('group-select').value = 'none';
  renderFySelect();
  renderMultiFilters();
  loadProjects();
}

function openCreateModal() {
  if (state.role !== 'admin') return;
  openProjectDrawer({
    project: null,
    mode: 'create',
    meta: state.meta,
    engagements: state.engagements,
    onSaved: refreshAll,
    onDeleted: refreshAll,
    onToast: showToast,
  });
}

function openImportModal() {
  if (state.role !== 'admin') return;
  openExcelImportModal({
    onImported: refreshAll,
    onToast: showToast,
  });
}

function bindGlobalEvents() {
  // Mobile nav drawer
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

  // Role switcher
  document.getElementById('role-select').addEventListener('change', (e) => {
    state.role = e.target.value;
    setRole(state.role);
    updateRoleUI();
    renderWorkspace();
  });

  // Search bar
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  searchInput.addEventListener('input', () => {
    state.filters.search = searchInput.value;
    searchClear.classList.toggle('hidden', !searchInput.value);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadProjects(), 200);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.filters.search = '';
    searchClear.classList.add('hidden');
    loadProjects();
  });

  // FY select, Group By, Reset, Zoom
  document.getElementById('fy-select').addEventListener('change', (e) => {
    state.filters.fiscalYear = e.target.value;
    loadProjects();
  });
  document.getElementById('group-select').addEventListener('change', (e) => {
    state.groupBy = e.target.value;
    state.collapsedGroups.clear();
    renderWorkspace();
  });
  document.getElementById('btn-reset-filters').addEventListener('click', resetAllFilters);

  document.querySelectorAll('.zoom-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.zoom = btn.dataset.zoom;
      document.querySelectorAll('.zoom-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderWorkspace();
    });
  });

  // Primary & Import CTAs
  document.getElementById('btn-new-project').addEventListener('click', openCreateModal);
  document.getElementById('btn-import-excel').addEventListener('click', openImportModal);

  // Export Menu
  const exportBtn = document.getElementById('btn-export-trigger');
  const exportMenu = document.getElementById('export-popover');
  exportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !exportMenu.classList.contains('hidden');
    exportMenu.classList.toggle('hidden', isOpen);
    exportBtn.setAttribute('aria-expanded', String(!isOpen));
  });

  const handleExport = async (scope) => {
    exportMenu.classList.add('hidden');
    exportBtn.setAttribute('aria-expanded', 'false');
    const count = scope === 'all' ? state.totalCount : state.projects.length;
    if (count === 0) {
      showToast(
        'warning',
        'No projects available to export for the selected view. Adjust your filters or add projects first.'
      );
      return;
    }
    try {
      await api.exportExcel(scope, state.filters);
      showToast('success', 'Excel export downloaded.');
    } catch (err) {
      showToast(err.code === 'EMPTY_EXPORT' ? 'warning' : 'error', err.message);
    }
  };
  document.getElementById('btn-export-filtered').addEventListener('click', () => handleExport('filtered'));
  document.getElementById('btn-export-all').addEventListener('click', () => handleExport('all'));

  // Close popovers on outside click / Escape
  document.addEventListener('click', () => {
    if (openPopoverKey) {
      openPopoverKey = null;
      renderMultiFilters();
    }
    exportMenu.classList.add('hidden');
    exportBtn.setAttribute('aria-expanded', 'false');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const cRoot = document.getElementById('confirm-root');
      const mRoot = document.getElementById('modal-root');
      if (cRoot.innerHTML) {
        const cancelBtn = cRoot.querySelector('#tech-cancel, #del-cancel');
        if (cancelBtn) cancelBtn.click();
        else cRoot.innerHTML = '';
      } else if (mRoot.innerHTML) {
        const closeBtn = mRoot.querySelector('#drawer-close, #imp-close, #ro-close');
        if (closeBtn) closeBtn.click();
        else mRoot.innerHTML = '';
      } else if (openPopoverKey) {
        openPopoverKey = null;
        renderMultiFilters();
      }
      exportMenu.classList.add('hidden');
    }
  });
}

async function init() {
  hydrateStaticIcons();
  updateRoleUI();
  bindGlobalEvents();
  try {
    state.meta = await api.getMeta();
    state.currentFiscalYear = state.meta.currentFiscalYear;
    state.filters.fiscalYear = state.currentFiscalYear;
    state.engagements = await api.getEngagements();
    renderFySelect();
    renderMultiFilters();
    await loadProjects();
  } catch (err) {
    state.loading = false;
    showToast('error', err.message || 'Unable to initialize PMO Gantt Tracker.');
    renderWorkspace();
  }
}

init();
