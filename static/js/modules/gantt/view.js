import { showToasterAlert } from '../../shared/alerts.js';
import { closeActiveDateRangePopover, isDateRangePopoverOpen } from '../../shared/dateRange.js';
import { buildDynamicFyOptions, formatFyLabel, getFiscalYearNumber } from '../../shared/fiscalYear.js';
import { Icons } from '../../shared/icons.js';
import { escapeHtml } from '../../shared/ui.js';
import { projectsApi } from '../projects/api.js';
import {
  openDeleteConfirmDialog,
  openExcelImportModal,
  openProjectDrawer,
} from '../projects/modals.js';
import { renderGantt } from './timeline.js';

function createWorkspaceMarkup() {
  return `
    <!-- 2-Row Workspace Toolbar Card -->
    <section class="toolbar-card" aria-label="Gantt workspace controls">
      <div class="toolbar-row toolbar-row-1">
        <div class="search-box" role="search">
          <span class="search-icon" id="search-icon" aria-hidden="true"></span>
          <input
            type="text"
            id="search-input"
            class="search-input"
            placeholder="Search code, name, engagement, or owner..."
            aria-label="Search projects by code, name, client engagement, or owner"
          />
          <button type="button" class="search-clear hidden" id="search-clear" aria-label="Clear search"></button>
        </div>
        <div class="toolbar-actions">
          <div class="export-menu-wrap">
            <button type="button" class="btn btn-outline btn-sm" id="btn-export-trigger" aria-haspopup="menu" aria-expanded="false"></button>
            <div class="dropdown-popover export-popover hidden" id="export-popover" role="menu" aria-label="Export to Excel options">
              <button type="button" class="popover-item" role="menuitem" id="btn-export-filtered">
                <span class="popover-item-title">Export Filtered View</span>
                <span class="popover-item-sub" id="export-filtered-count">0 matching project(s)</span>
              </button>
              <button type="button" class="popover-item" role="menuitem" id="btn-export-all">
                <span class="popover-item-title">Export All Projects</span>
                <span class="popover-item-sub" id="export-all-count">0 total project(s)</span>
              </button>
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="btn-import-excel"></button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-project"></button>
        </div>
      </div>

      <div class="toolbar-row toolbar-row-2">
        <div class="filter-cluster" id="filter-cluster">
          <label for="fy-select" class="sr-only">Fiscal Year</label>
          <select id="fy-select" class="toolbar-select" aria-label="Filter by Fiscal Year"></select>

          <div class="multi-filter-wrap" data-filter="sbu"></div>
          <div class="multi-filter-wrap" data-filter="technology"></div>
          <div class="multi-filter-wrap" data-filter="chargingType"></div>
          <div class="multi-filter-wrap" data-filter="clientEngagementId"></div>
          <div class="multi-filter-wrap" data-filter="status"></div>
          <div class="multi-filter-wrap" data-filter="ragHealth"></div>

          <div class="group-select-wrap">
            <span class="group-icon" id="group-icon" aria-hidden="true"></span>
            <label for="group-select" class="sr-only">Group projects by</label>
            <select id="group-select" class="toolbar-select group-select" aria-label="Group projects by">
              <option value="none">Group: None</option>
              <option value="sbu">Group: SBU</option>
              <option value="clientEngagement">Group: Client Engagement</option>
              <option value="technology">Group: Technology</option>
              <option value="chargingType">Group: Charging Type</option>
            </select>
          </div>

          <button type="button" class="btn btn-label btn-sm" id="btn-reset-filters" disabled></button>
        </div>

        <div class="zoom-segmented" role="group" aria-label="Timeline zoom level">
          <button type="button" class="zoom-btn" data-zoom="month">Month</button>
          <button type="button" class="zoom-btn active" data-zoom="quarter">Quarter</button>
          <button type="button" class="zoom-btn" data-zoom="year">Fiscal Year</button>
        </div>
      </div>
    </section>

    <!-- Interactive Gantt Timeline Container -->
    <section class="gantt-container" role="region" aria-label="Project Gantt Chart Timeline">
      <div class="gantt-scroll-wrapper" id="gantt-scroll-wrapper"></div>
      <footer class="gantt-legend" aria-label="Gantt chart legend">
        <span class="legend-item"><span class="legend-swatch swatch-planned"></span>Planned</span>
        <span class="legend-item"><span class="legend-swatch swatch-progress"></span>% Progress</span>
        <span class="legend-item"><span class="legend-swatch swatch-actual-ok"></span>Actual On Track</span>
        <span class="legend-item"><span class="legend-swatch swatch-actual-risk"></span>Actual At Risk</span>
        <span class="legend-item"><span class="legend-swatch swatch-actual-delay"></span>Actual Delayed</span>
        <span class="legend-item"><span class="legend-diamond diamond-pending"></span>Milestone Pending</span>
        <span class="legend-item"><span class="legend-diamond diamond-done"></span>Milestone Completed</span>
        <span class="legend-item"><span class="legend-today"></span>Today</span>
      </footer>
    </section>`;
}

export function createGanttView() {
  let rootContainer = null;
  let openPopoverKey = null;
  let searchTimer = null;
  let focusTimer = null;
  let cleanups = [];
  let mounted = false;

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

  const showToast = (type, message) => showToasterAlert({ variant: type, message });

  const q = (selector) => rootContainer?.querySelector(selector);

  const hydrateToolbarIcons = () => {
    q('#search-icon').innerHTML = Icons.search();
    q('#search-clear').innerHTML = Icons.dismiss();
    q('#btn-export-trigger').innerHTML =
      `${Icons.download()} Export Excel ${Icons.chevronDown()}`;
    q('#btn-import-excel').innerHTML = `${Icons.upload()} Import Excel`;
    q('#btn-new-project').innerHTML = `${Icons.add()} New Project`;
    q('#group-icon').innerHTML = Icons.group();
    q('#btn-reset-filters').innerHTML = `${Icons.reset()} Reset`;
  };

  const updateToolbarRoleControls = () => {
    if (!rootContainer) return;
    const isAdmin = state.role === 'admin';
    q('#btn-import-excel')?.classList.toggle('hidden', !isAdmin);
    q('#btn-new-project')?.classList.toggle('hidden', !isAdmin);
  };

  const isAtDefaultFilters = () => {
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
  };

  const updateResetAndExportCounts = () => {
    if (!rootContainer) return;
    const resetBtn = q('#btn-reset-filters');
    if (resetBtn) resetBtn.disabled = isAtDefaultFilters();
    const filtCount = q('#export-filtered-count');
    const allCount = q('#export-all-count');
    if (filtCount) filtCount.textContent = `${state.projects.length} matching project(s)`;
    if (allCount) allCount.textContent = `${state.totalCount} total project(s)`;
  };

  const renderFySelect = () => {
    const sel = q('#fy-select');
    if (!sel) return;
    const options = buildDynamicFyOptions(state.currentFiscalYear, state.projects);
    sel.innerHTML =
      options
        .map(
          (o) =>
            `<option value="${o.value}" ${o.value === state.filters.fiscalYear ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
        )
        .join('') +
      `<option value="ALL" ${state.filters.fiscalYear === 'ALL' ? 'selected' : ''}>All Fiscal Years</option>`;
  };

  const renderMultiFilters = () => {
    if (!state.meta || !rootContainer) return;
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
      const wrap = rootContainer.querySelector(`.multi-filter-wrap[data-filter="${def.key}"]`);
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
          const term = searchInput.value.trim().toLowerCase();
          wrap.querySelectorAll('.filter-option').forEach((opt) => {
            opt.classList.toggle('hidden', term && !opt.dataset.label.includes(term));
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
  };

  const renderWorkspace = () => {
    if (!mounted || !rootContainer) return;
    updateResetAndExportCounts();
    const container = q('#gantt-scroll-wrapper');
    if (!container) return;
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
          await projectsApi.deleteProject(proj.id);
          showToast('success', `Project ${proj.projectCode} was permanently deleted.`);
          await refreshAll();
        });
      },
    });
  };

  const loadProjects = async () => {
    state.loading = true;
    renderWorkspace();
    try {
      const res = await projectsApi.getProjects(state.filters);
      if (!mounted) return;
      state.projects = res.projects || [];
      state.totalCount = res.totalCount ?? state.projects.length;
      renderFySelect();
    } catch (err) {
      if (mounted) showToast('error', err.message || 'Failed to load projects.');
    } finally {
      if (mounted) {
        state.loading = false;
        renderWorkspace();
      }
    }
  };

  const refreshAll = async () => {
    try {
      state.engagements = await projectsApi.getEngagements();
      if (mounted) renderMultiFilters();
    } catch {
      // non-fatal
    }
    if (mounted) await loadProjects();
  };

  const resetAllFilters = () => {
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
    const searchInput = q('#search-input');
    if (searchInput) searchInput.value = '';
    q('#search-clear')?.classList.add('hidden');
    const groupSel = q('#group-select');
    if (groupSel) groupSel.value = 'none';
    renderFySelect();
    renderMultiFilters();
    loadProjects();
  };

  const openCreateModal = () => {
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
  };

  const openImportModal = () => {
    if (state.role !== 'admin') return;
    openExcelImportModal({
      onImported: refreshAll,
      onToast: showToast,
    });
  };

  const bindViewEvents = () => {
    const searchInput = q('#search-input');
    const searchClear = q('#search-clear');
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

    q('#fy-select').addEventListener('change', (e) => {
      state.filters.fiscalYear = e.target.value;
      loadProjects();
    });
    q('#group-select').addEventListener('change', (e) => {
      state.groupBy = e.target.value;
      state.collapsedGroups.clear();
      renderWorkspace();
    });
    q('#btn-reset-filters').addEventListener('click', resetAllFilters);

    rootContainer.querySelectorAll('.zoom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.zoom = btn.dataset.zoom;
        rootContainer
          .querySelectorAll('.zoom-btn')
          .forEach((b) => b.classList.toggle('active', b === btn));
        renderWorkspace();
      });
    });

    q('#btn-new-project').addEventListener('click', openCreateModal);
    q('#btn-import-excel').addEventListener('click', openImportModal);

    const exportBtn = q('#btn-export-trigger');
    const exportMenu = q('#export-popover');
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
        await projectsApi.exportExcel(scope, state.filters);
        showToast('success', 'Excel export downloaded.');
      } catch (err) {
        showToast(err.code === 'EMPTY_EXPORT' ? 'warning' : 'error', err.message);
      }
    };
    q('#btn-export-filtered').addEventListener('click', () => handleExport('filtered'));
    q('#btn-export-all').addEventListener('click', () => handleExport('all'));

    const onDocClick = () => {
      if (openPopoverKey) {
        openPopoverKey = null;
        renderMultiFilters();
      }
      exportMenu.classList.add('hidden');
      exportBtn.setAttribute('aria-expanded', 'false');
    };

    const onDocKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isDateRangePopoverOpen()) {
          closeActiveDateRangePopover();
          return;
        }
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
    };

    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKeyDown);
    cleanups.push(
      () => document.removeEventListener('click', onDocClick),
      () => document.removeEventListener('keydown', onDocKeyDown)
    );
  };

  const applyDeepFocus = async (focusId) => {
    // Clear conflicting non-FY filters & grouping so target row is never hidden
    state.filters.search = '';
    state.filters.sbu = [];
    state.filters.technology = [];
    state.filters.chargingType = [];
    state.filters.clientEngagementId = [];
    state.filters.status = [];
    state.filters.ragHealth = [];
    state.groupBy = 'none';
    state.collapsedGroups.clear();

    const searchInput = q('#search-input');
    const searchClear = q('#search-clear');
    const groupSelect = q('#group-select');
    if (searchInput) searchInput.value = '';
    if (searchClear) searchClear.classList.add('hidden');
    if (groupSelect) groupSelect.value = 'none';
    renderMultiFilters();

    await loadProjects();
    if (!mounted) return;

    if (!state.projects.some((p) => p.id === focusId)) {
      const allRes = await projectsApi.getProjects({ fiscalYear: 'ALL' });
      if (!mounted) return;
      const target = (allRes.projects || []).find((p) => p.id === focusId);
      if (target) {
        const targetFy = target.plannedStartDate
          ? formatFyLabel(getFiscalYearNumber(target.plannedStartDate))
          : 'ALL';
        state.filters.fiscalYear = targetFy;
        renderFySelect();
        await loadProjects();
        if (!mounted) return;
        if (!state.projects.some((p) => p.id === focusId)) {
          state.filters.fiscalYear = 'ALL';
          renderFySelect();
          await loadProjects();
          if (!mounted) return;
        }
      }
    }

    requestAnimationFrame(() => {
      if (!mounted || !rootContainer) return;
      const safeId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(focusId) : focusId;
      const row = rootContainer.querySelector(`.gantt-project-row[data-project-id="${safeId}"]`);
      if (row) {
        const reducedMotion =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        row.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        row.querySelector('.project-title-btn')?.focus({ preventScroll: true });
        row.classList.remove('gantt-row-highlight');
        void row.offsetWidth;
        row.classList.add('gantt-row-highlight');
        clearTimeout(focusTimer);
        focusTimer = setTimeout(() => {
          row.classList.remove('gantt-row-highlight');
        }, 2500);
      }
    });

    if (window.location.hash.includes('?')) {
      window.history.replaceState(null, '', '#/gantt');
    }
  };

  return {
    id: 'gantt',

    async mount(container, ctx) {
      rootContainer = container;
      mounted = true;
      cleanups = [];
      openPopoverKey = null;
      state.role = ctx?.getRole ? ctx.getRole() : 'admin';

      container.innerHTML = createWorkspaceMarkup();
      hydrateToolbarIcons();
      updateToolbarRoleControls();
      bindViewEvents();

      try {
        state.meta = await projectsApi.getMeta();
        if (!mounted) return;
        state.currentFiscalYear = state.meta.currentFiscalYear;
        state.filters.fiscalYear = state.currentFiscalYear;
        state.engagements = await projectsApi.getEngagements();
        if (!mounted) return;
        renderFySelect();
        renderMultiFilters();
        if (ctx?.params?.focus) {
          await applyDeepFocus(ctx.params.focus);
        } else {
          await loadProjects();
        }
      } catch (err) {
        if (mounted) {
          state.loading = false;
          showToast('error', err.message || 'Unable to initialize PMO Gantt Tracker.');
          renderWorkspace();
        }
      }
    },

    onRoleChange(newRole) {
      state.role = newRole;
      updateToolbarRoleControls();
      renderWorkspace();
    },

    unmount() {
      mounted = false;
      clearTimeout(searchTimer);
      clearTimeout(focusTimer);
      focusTimer = null;
      closeActiveDateRangePopover();
      for (const fn of cleanups) fn();
      cleanups = [];
      const mRoot = document.getElementById('modal-root');
      const cRoot = document.getElementById('confirm-root');
      const tooltipEl = document.getElementById('gantt-tooltip');
      if (mRoot) mRoot.innerHTML = '';
      if (cRoot) cRoot.innerHTML = '';
      if (tooltipEl) tooltipEl.classList.add('hidden');
      if (rootContainer) rootContainer.innerHTML = '';
      rootContainer = null;
    },
  };
}

export const ganttView = createGanttView();
