import { showToasterAlert } from '../../shared/alerts.js';
import { closeActiveDateRangePopover, isDateRangePopoverOpen } from '../../shared/dateRange.js';
import {
  buildDynamicFyOptions,
  formatFyLabel,
  getFiscalYearNumber,
  getFyBounds,
  parseFyLabel,
  parseUtcDate,
} from '../../shared/fiscalYear.js';
import { Icons } from '../../shared/icons.js';
import { escapeHtml } from '../../shared/ui.js';
import { projectsApi } from '../projects/api.js';
import {
  getSharedFilters,
  initSharedFilters,
  isSharedFiltersDefault,
  resetSharedFilters,
  setSharedFilter,
} from '../projects/filterStore.js';
import { openProjectDrawer, reconcileOpenDrawerRole } from '../projects/modals.js';
import { renderGantt } from './timeline.js';

const LEFT_PANE_STORAGE_KEY = 'pmo_gantt_left_pane_width';
const DEFAULT_LEFT_PANE_WIDTH = 420;
const MS_PER_DAY = 86_400_000;

const ZOOM_OPTIONS = [
  { key: 'day', label: 'D', title: 'Day' },
  { key: 'week', label: 'W', title: 'Week' },
  { key: 'month', label: 'M', title: 'Month' },
  { key: 'quarter', label: 'QTR', title: 'Quarter' },
  { key: 'year', label: 'FY', title: 'Fiscal Year' },
];

function computeEffectiveFiscalYear(project, syncedFy) {
  if (!project || !syncedFy || syncedFy === 'ALL') {
    return syncedFy || 'ALL';
  }
  try {
    const { startMs, endMs } = getFyBounds(parseFyLabel(syncedFy));
    const plannedOverlap =
      project.plannedStartDate &&
      project.plannedEndDate &&
      parseUtcDate(project.plannedStartDate) < endMs &&
      parseUtcDate(project.plannedEndDate) + MS_PER_DAY > startMs;
    const actualOverlap =
      project.actualStartDate &&
      parseUtcDate(project.actualStartDate) < endMs &&
      (project.actualEndDate
        ? parseUtcDate(project.actualEndDate) + MS_PER_DAY > startMs
        : true);
    if (plannedOverlap || actualOverlap) {
      return syncedFy;
    }
    if (project.plannedStartDate && project.plannedEndDate) {
      const startFy = getFiscalYearNumber(project.plannedStartDate);
      const endFy = getFiscalYearNumber(project.plannedEndDate);
      return startFy === endFy ? formatFyLabel(startFy) : 'ALL';
    }
    if (project.plannedStartDate) {
      return formatFyLabel(getFiscalYearNumber(project.plannedStartDate));
    }
  } catch {
    return 'ALL';
  }
  return 'ALL';
}

function getLeftPaneBounds() {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  if (vw <= 991) {
    return {
      min: 240,
      max: Math.max(240, Math.min(520, Math.floor(vw * 0.55))),
    };
  }
  return {
    min: 320,
    max: Math.max(320, Math.min(760, Math.floor(vw * 0.6))),
  };
}

function clampLeftPaneWidth(val, bounds = getLeftPaneBounds()) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) {
    return Math.max(bounds.min, Math.min(bounds.max, DEFAULT_LEFT_PANE_WIDTH));
  }
  return Math.max(bounds.min, Math.min(bounds.max, Math.round(num)));
}

function readPersistedLeftPaneWidth() {
  const bounds = getLeftPaneBounds();
  try {
    const raw = window.localStorage.getItem(LEFT_PANE_STORAGE_KEY);
    if (raw === null || raw === '') return clampLeftPaneWidth(DEFAULT_LEFT_PANE_WIDTH, bounds);
    return clampLeftPaneWidth(Number(raw), bounds);
  } catch {
    return clampLeftPaneWidth(DEFAULT_LEFT_PANE_WIDTH, bounds);
  }
}

function persistLeftPaneWidth(width) {
  try {
    window.localStorage.setItem(LEFT_PANE_STORAGE_KEY, String(Math.round(width)));
  } catch {
    // ignore storage errors
  }
}

function clearPersistedLeftPaneWidth() {
  try {
    window.localStorage.removeItem(LEFT_PANE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function createWorkspaceMarkup() {
  return `
    <div class="gantt-workspace" id="gantt-workspace">
    <!-- Page Header Row (Matches #/projects & #/resources) -->
    <header class="gantt-header">
      <div class="gantt-header-left">
        <h2 class="gantt-page-title">Gantt Chart</h2>
      </div>
      <div class="gantt-header-actions">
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
      </div>
    </header>

    <!-- 2-Row Style Outlined Filter Card (Matches #/projects) -->
    <section class="gantt-filter-card" aria-label="Gantt workspace controls">
      <div class="gantt-filter-row" id="filter-cluster">
        <div class="gantt-filter-fy">
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="fy-select">Fiscal Year</label>
              <select id="fy-select" class="outlined-select" aria-label="Filter by Fiscal Year"></select>
            </div>
            <div class="outlined-helper"></div>
          </div>
        </div>

        <div class="multi-filter-wrap gantt-filter-item" data-filter="sbu"></div>
        <div class="multi-filter-wrap gantt-filter-item" data-filter="technology"></div>
        <div class="multi-filter-wrap gantt-filter-item" data-filter="chargingType"></div>
        <div class="multi-filter-wrap gantt-filter-item gantt-filter-engagement" data-filter="clientEngagementId"></div>
        <div class="multi-filter-wrap gantt-filter-item" data-filter="status"></div>
        <div class="multi-filter-wrap gantt-filter-item" data-filter="ragHealth"></div>

        <button type="button" class="btn btn-label btn-sm gantt-reset-btn" id="btn-reset-filters" disabled></button>
      </div>

      <div class="gantt-controls-row">
        <div class="gantt-search-field" role="search">
          <div class="outlined-field" id="gantt-search-outlined-field">
            <div class="outlined-box gantt-search-box">
              <span class="gantt-search-leading" id="search-icon" aria-hidden="true"></span>
              <label class="outlined-label" for="search-input">Search code, project, client, or owner</label>
              <input
                type="text"
                id="search-input"
                class="outlined-input gantt-search-input"
                aria-label="Search projects by code, name, client engagement, or owner"
              />
              <button type="button" class="search-clear hidden" id="search-clear" aria-label="Clear search"></button>
            </div>
            <div class="outlined-helper"></div>
          </div>
        </div>

        <div class="gantt-group-field">
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="group-select">Group by</label>
              <select id="group-select" class="outlined-select" aria-label="Group projects by">
                <option value="none">None</option>
                <option value="sbu">SBU</option>
                <option value="clientEngagement">Client Engagement</option>
                <option value="technology">Technology</option>
                <option value="chargingType">Charging Type</option>
              </select>
            </div>
            <div class="outlined-helper"></div>
          </div>
        </div>

        <div class="ds-toggle-group gantt-zoom-toggle" role="group" aria-label="Timeline zoom period">
          ${ZOOM_OPTIONS.map(
            (opt) => `
            <button
              type="button"
              class="ds-toggle-btn ${opt.key === 'month' ? 'is-selected' : ''}"
              data-zoom="${opt.key}"
              aria-pressed="${opt.key === 'month' ? 'true' : 'false'}"
              aria-label="${opt.title}"
              title="${opt.title}"
            >${opt.label}</button>`
          ).join('')}
        </div>
      </div>
    </section>

    <!-- Active Project Focus Chip Row (CR-014 — Gantt-Only Non-Destructive Overlay) -->
    <div class="gantt-active-chips-row hidden" id="gantt-active-chips-row" role="region" aria-label="Active project filter">
      <span class="gantt-active-chips-label">Active filter:</span>
      <button type="button" class="ds-filter-chip is-selected gantt-focus-chip" id="gantt-focus-chip"></button>
    </div>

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
    </section>
    </div>`;
}

export function createGanttView() {
  let rootContainer = null;
  let navCtx = null;
  let openPopoverKey = null;
  let searchTimer = null;
  let focusTimer = null;
  let activeDragCleanup = null;
  let pendingAutoScrollToday = false;
  let cleanups = [];
  let mounted = false;

  const state = {
    meta: null,
    engagements: [],
    projects: [],
    focusedProject: null,
    totalCount: 0,
    loading: true,
    role: 'admin',
    currentFiscalYear: 'FY27',
    filters: getSharedFilters(),
    groupBy: 'none',
    zoom: 'month',
    leftPaneWidth: DEFAULT_LEFT_PANE_WIDTH,
    leftPaneBounds: getLeftPaneBounds(),
    expandedProjects: new Set(),
    collapsedGroups: new Set(),
  };

  const showToast = (type, message) => showToasterAlert({ variant: type, message });

  const q = (selector) => rootContainer?.querySelector(selector);

  const renderFocusChip = () => {
    const row = q('#gantt-active-chips-row');
    const chip = q('#gantt-focus-chip');
    if (!row || !chip) return;
    if (!state.focusedProject) {
      row.classList.add('hidden');
      chip.innerHTML = '';
      return;
    }
    const p = state.focusedProject;
    const fullText = `Project: ${p.projectCode} — ${p.projectName}`;
    chip.title = fullText;
    chip.setAttribute('aria-label', `Remove project filter: ${p.projectCode} — ${p.projectName}`);
    chip.innerHTML = `
      <span class="gantt-focus-chip-label">${escapeHtml(fullText)}</span>
      <span class="gantt-focus-chip-close" aria-hidden="true">${Icons.dismiss()}</span>`;
    row.classList.remove('hidden');
  };

  const clearFocusOverlay = ({ reload = true, moveFocus = false } = {}) => {
    state.focusedProject = null;
    renderFocusChip();
    if (moveFocus) {
      q('#search-input')?.focus();
    }
    if (reload) {
      loadProjects();
    }
  };

  const applyLeftPaneWidth = (width, { save = false } = {}) => {
    const bounds = getLeftPaneBounds();
    state.leftPaneBounds = bounds;
    const clamped = clampLeftPaneWidth(width, bounds);
    state.leftPaneWidth = clamped;

    const ganttContainer = q('.gantt-container');
    if (ganttContainer) {
      if (window.innerWidth > 575) {
        ganttContainer.style.setProperty('--left-pane-width', `${clamped}px`);
      } else {
        ganttContainer.style.removeProperty('--left-pane-width');
      }
    }

    const resizer = q('#gantt-col-resizer');
    if (resizer) {
      resizer.setAttribute('aria-valuemin', String(bounds.min));
      resizer.setAttribute('aria-valuemax', String(bounds.max));
      resizer.setAttribute('aria-valuenow', String(clamped));
    }

    if (save) {
      persistLeftPaneWidth(clamped);
    }
  };

  const bindColumnResizer = () => {
    if (activeDragCleanup) {
      activeDragCleanup();
      activeDragCleanup = null;
    }
    const resizer = q('#gantt-col-resizer');
    if (!resizer) return;

    resizer.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || window.innerWidth <= 575) return;
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = state.leftPaneWidth;
      resizer.classList.add('is-dragging');
      document.body.classList.add('gantt-resizing');

      const onMove = (moveEv) => {
        const delta = moveEv.clientX - startX;
        applyLeftPaneWidth(startWidth + delta, { save: false });
      };

      const finish = () => {
        resizer.classList.remove('is-dragging');
        document.body.classList.remove('gantt-resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        activeDragCleanup = null;
        persistLeftPaneWidth(state.leftPaneWidth);
      };

      activeDragCleanup = () => {
        resizer.classList.remove('is-dragging');
        document.body.classList.remove('gantt-resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    });

    resizer.addEventListener('dblclick', (e) => {
      e.preventDefault();
      clearPersistedLeftPaneWidth();
      applyLeftPaneWidth(DEFAULT_LEFT_PANE_WIDTH, { save: false });
    });

    resizer.addEventListener('keydown', (e) => {
      if (window.innerWidth <= 575) return;
      const step = e.shiftKey ? 48 : 16;
      const bounds = getLeftPaneBounds();
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        applyLeftPaneWidth(state.leftPaneWidth - step, { save: true });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        applyLeftPaneWidth(state.leftPaneWidth + step, { save: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        applyLeftPaneWidth(bounds.min, { save: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        applyLeftPaneWidth(bounds.max, { save: true });
      } else if (e.key === 'Enter' || e.key === '0') {
        e.preventDefault();
        clearPersistedLeftPaneWidth();
        applyLeftPaneWidth(DEFAULT_LEFT_PANE_WIDTH, { save: false });
      }
    });
  };

  const hydrateToolbarIcons = () => {
    q('#search-icon').innerHTML = Icons.search();
    q('#search-clear').innerHTML = Icons.dismiss();
    q('#btn-export-trigger').innerHTML =
      `${Icons.download()} Export Excel ${Icons.chevronDown()}`;
    q('#btn-reset-filters').innerHTML = `${Icons.reset()} Reset`;
  };

  const isAtDefaultFilters = () =>
    !state.focusedProject &&
    state.groupBy === 'none' &&
    isSharedFiltersDefault(state.currentFiscalYear);

  const updateResetAndExportCounts = () => {
    if (!rootContainer) return;
    const resetBtn = q('#btn-reset-filters');
    if (resetBtn) resetBtn.disabled = isAtDefaultFilters();
    const filtCount = q('#export-filtered-count');
    const allCount = q('#export-all-count');
    const visibleCount = state.focusedProject ? 1 : state.projects.length;
    if (filtCount) filtCount.textContent = `${visibleCount} matching project(s)`;
    if (allCount) allCount.textContent = `${state.totalCount} total project(s)`;
  };

  const renderFySelect = () => {
    const sel = q('#fy-select');
    if (!sel) return;
    const projectsForFy = state.focusedProject
      ? [...state.projects, state.focusedProject]
      : state.projects;
    const options = buildDynamicFyOptions(state.currentFiscalYear, projectsForFy);
    sel.innerHTML =
      options
        .map(
          (o) =>
            `<option value="${o.value}" ${o.value === state.filters.fiscalYear ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
        )
        .join('') +
      `<option value="ALL" ${state.filters.fiscalYear === 'ALL' ? 'selected' : ''}>All FYs</option>`;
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
      const selected = state.filters[def.key] || [];
      const isOpen = openPopoverKey === def.key;

      let displayValue = 'All';
      let valueToneClass = 'is-all';
      if (selected.length === 1) {
        const match = def.options.find((o) => o.value === selected[0]);
        displayValue = match ? match.label : selected[0];
        valueToneClass = 'is-single';
      } else if (selected.length > 1) {
        displayValue = `${selected.length} selected`;
        valueToneClass = 'is-multi';
      }

      wrap.innerHTML = `
        <div class="outlined-field has-value ${isOpen ? 'is-focused' : ''} ${selected.length ? 'has-active' : ''}">
          <button type="button" class="outlined-box gantt-multi-trigger" aria-haspopup="listbox" aria-expanded="${isOpen}" aria-label="${escapeHtml(def.label)}: ${escapeHtml(displayValue)}">
            <span class="outlined-label">${escapeHtml(def.label)}</span>
            <span class="gantt-multi-value ${valueToneClass}">${escapeHtml(displayValue)}</span>
            <span class="outlined-trailing-icon" aria-hidden="true">${Icons.chevronDown()}</span>
          </button>
          <div class="outlined-helper"></div>
        </div>
        ${
          isOpen
            ? `<div class="dropdown-popover" role="listbox" aria-multiselectable="true">
                ${
                  def.searchable
                    ? `<input type="text" class="filter-search-input" placeholder="Search ${escapeHtml(def.label)}..." aria-label="Search ${escapeHtml(def.label)}" />`
                    : ''
                }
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
                      : '<div class="filter-option" style="color:var(--color-text-muted)">No options yet</div>'
                  }
                </div>
              </div>`
            : ''
        }`;

      wrap.querySelector('.gantt-multi-trigger').addEventListener('click', (e) => {
        e.stopPropagation();
        openPopoverKey = openPopoverKey === def.key ? null : def.key;
        q('#export-popover')?.classList.add('hidden');
        renderMultiFilters();
      });

      if (isOpen) {
        const pop = wrap.querySelector('.dropdown-popover');
        pop.addEventListener('click', (e) => e.stopPropagation());
        const searchIn = pop.querySelector('.filter-search-input');
        if (searchIn) {
          searchIn.focus();
          searchIn.addEventListener('input', () => {
            const term = searchIn.value.trim().toLowerCase();
            pop.querySelectorAll('.filter-option[data-label]').forEach((opt) => {
              opt.classList.toggle('hidden', Boolean(term && !opt.dataset.label.includes(term)));
            });
          });
        }
        pop.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          cb.addEventListener('change', () => {
            const val = cb.value;
            const currentArr = state.filters[def.key] || [];
            const nextArr = cb.checked
              ? currentArr.includes(val)
                ? currentArr
                : [...currentArr, val]
              : currentArr.filter((x) => x !== val);
            if (state.focusedProject) {
              state.focusedProject = null;
              renderFocusChip();
            }
            state.filters = setSharedFilter(def.key, nextArr);
            renderMultiFilters();
            loadProjects();
          });
        });
      }
    }
  };

  const renderWorkspace = () => {
    if (!mounted || !rootContainer) return;
    renderFocusChip();
    updateResetAndExportCounts();
    const container = q('#gantt-scroll-wrapper');
    if (!container) return;

    const visibleProjects = state.focusedProject ? [state.focusedProject] : state.projects;
    const effectiveFiscalYear = state.focusedProject
      ? computeEffectiveFiscalYear(state.focusedProject, state.filters.fiscalYear)
      : state.filters.fiscalYear;

    const renderState = {
      ...state,
      projects: visibleProjects,
      filters: {
        ...state.filters,
        fiscalYear: effectiveFiscalYear,
      },
    };

    const scale = renderGantt(container, renderState, {
      onGoToProjects: () => {
        if (navCtx?.navigate) navCtx.navigate('projects');
        else window.location.hash = '#/projects';
      },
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
        const proj =
          state.focusedProject?.id === id
            ? state.focusedProject
            : state.projects.find((p) => p.id === id);
        if (!proj) return;
        openProjectDrawer({
          project: proj,
          mode: state.role === 'admin' ? 'edit' : 'readonly',
          meta: state.meta,
          engagements: state.engagements,
          onSaved: refreshAll,
          onDeleted: async () => {
            if (state.focusedProject?.id === id) {
              state.focusedProject = null;
              renderFocusChip();
            }
            await refreshAll();
          },
          onToast: showToast,
        });
      },
    });

    bindColumnResizer();

    if (pendingAutoScrollToday) {
      pendingAutoScrollToday = false;
      if (scale && scale.todayX !== null) {
        requestAnimationFrame(() => {
          const scroller = q('#gantt-scroll-wrapper');
          if (!mounted || !scroller) return;
          const paneW = window.innerWidth > 575 ? state.leftPaneWidth : 190;
          const visibleCanvasW = Math.max(0, scroller.clientWidth - paneW);
          scroller.scrollLeft = Math.max(0, Math.round(scale.todayX - visibleCanvasW / 2));
        });
      }
    }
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
    if (!mounted) return;
    if (state.focusedProject) {
      try {
        const updated = await projectsApi.getProject(state.focusedProject.id);
        if (!mounted) return;
        state.focusedProject = updated;
      } catch {
        if (!mounted) return;
        state.focusedProject = null;
      }
      renderFocusChip();
    }
    if (mounted) await loadProjects();
  };

  const resetAllFilters = () => {
    clearTimeout(searchTimer);
    state.focusedProject = null;
    renderFocusChip();
    state.filters = resetSharedFilters(state.currentFiscalYear);
    state.groupBy = 'none';
    const searchInput = q('#search-input');
    if (searchInput) searchInput.value = '';
    q('#search-clear')?.classList.add('hidden');
    q('#gantt-search-outlined-field')?.classList.remove('has-value');
    const groupSel = q('#group-select');
    if (groupSel) groupSel.value = 'none';
    openPopoverKey = null;
    renderFySelect();
    renderMultiFilters();
    loadProjects();
  };

  const syncZoomToggleUI = () => {
    rootContainer?.querySelectorAll('.gantt-zoom-toggle .ds-toggle-btn').forEach((btn) => {
      const active = btn.dataset.zoom === state.zoom;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  const bindViewEvents = () => {
    const searchInput = q('#search-input');
    const searchClear = q('#search-clear');
    const searchField = q('#gantt-search-outlined-field');

    searchInput.addEventListener('input', () => {
      const val = searchInput.value;
      if (state.focusedProject) {
        state.focusedProject = null;
        renderFocusChip();
      }
      state.filters = setSharedFilter('search', val.trim());
      searchClear.classList.toggle('hidden', !val);
      searchField?.classList.toggle('has-value', Boolean(val));
      updateResetAndExportCounts();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadProjects(), 200);
    });
    searchClear.addEventListener('click', () => {
      clearTimeout(searchTimer);
      if (state.focusedProject) {
        state.focusedProject = null;
        renderFocusChip();
      }
      searchInput.value = '';
      state.filters = setSharedFilter('search', '');
      searchClear.classList.add('hidden');
      searchField?.classList.remove('has-value');
      loadProjects();
    });

    q('#fy-select').addEventListener('change', (e) => {
      if (state.focusedProject) {
        state.focusedProject = null;
        renderFocusChip();
      }
      state.filters = setSharedFilter('fiscalYear', e.target.value);
      if (state.zoom === 'day' || state.zoom === 'week') {
        pendingAutoScrollToday = true;
      }
      loadProjects();
    });
    q('#group-select').addEventListener('change', (e) => {
      state.groupBy = e.target.value;
      state.collapsedGroups.clear();
      renderWorkspace();
    });
    q('#btn-reset-filters').addEventListener('click', resetAllFilters);

    const focusChip = q('#gantt-focus-chip');
    focusChip?.addEventListener('click', () => {
      clearFocusOverlay({ reload: true, moveFocus: true });
    });
    focusChip?.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        clearFocusOverlay({ reload: true, moveFocus: true });
      }
    });

    rootContainer.querySelectorAll('.gantt-zoom-toggle .ds-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextZoom = btn.dataset.zoom;
        if (!nextZoom) return;
        state.zoom = nextZoom;
        syncZoomToggleUI();
        pendingAutoScrollToday = nextZoom === 'day' || nextZoom === 'week';
        renderWorkspace();
      });
    });

    const exportBtn = q('#btn-export-trigger');
    const exportMenu = q('#export-popover');
    exportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPopoverKey = null;
      renderMultiFilters();
      const isOpen = !exportMenu.classList.contains('hidden');
      exportMenu.classList.toggle('hidden', isOpen);
      exportBtn.setAttribute('aria-expanded', String(!isOpen));
    });
    exportMenu.addEventListener('click', (e) => e.stopPropagation());

    const handleExport = async (scope) => {
      exportMenu.classList.add('hidden');
      exportBtn.setAttribute('aria-expanded', 'false');
      const count =
        scope === 'all' ? state.totalCount : state.focusedProject ? 1 : state.projects.length;
      if (count === 0) {
        showToast(
          'warning',
          'No projects available to export for the selected view. Adjust your filters or add projects first.'
        );
        return;
      }
      try {
        const opts =
          scope === 'filtered' && state.focusedProject
            ? { projectId: state.focusedProject.id }
            : {};
        await projectsApi.exportExcel(scope, state.filters, opts);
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
          const cancelBtn = cRoot.querySelector('#tech-cancel, #del-cancel, #reopen-cancel');
          if (cancelBtn) cancelBtn.click();
          else cRoot.innerHTML = '';
        } else if (mRoot.innerHTML) {
          const closeBtn = mRoot.querySelector('#drawer-close, #imp-close, #ro-close');
          if (closeBtn) closeBtn.click();
          else mRoot.innerHTML = '';
        } else if (openPopoverKey) {
          const closedKey = openPopoverKey;
          openPopoverKey = null;
          renderMultiFilters();
          q(`.multi-filter-wrap[data-filter="${closedKey}"] .gantt-multi-trigger`)?.focus();
        }
        exportMenu.classList.add('hidden');
        exportBtn.setAttribute('aria-expanded', 'false');
      }
    };

    const onWindowResize = () => {
      applyLeftPaneWidth(state.leftPaneWidth, { save: false });
    };

    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKeyDown);
    window.addEventListener('resize', onWindowResize);
    cleanups.push(
      () => document.removeEventListener('click', onDocClick),
      () => document.removeEventListener('keydown', onDocKeyDown),
      () => window.removeEventListener('resize', onWindowResize)
    );
  };

  const applyDeepFocus = async (focusId) => {
    state.loading = true;
    renderWorkspace();

    const [projRes, listRes] = await Promise.allSettled([
      projectsApi.getProject(focusId),
      projectsApi.getProjects(state.filters),
    ]);
    if (!mounted) return;

    if (listRes.status === 'fulfilled' && listRes.value) {
      state.projects = listRes.value.projects || [];
      state.totalCount = listRes.value.totalCount ?? state.projects.length;
    }

    if (projRes.status === 'fulfilled' && projRes.value) {
      state.focusedProject = projRes.value;
      state.totalCount = Math.max(state.totalCount, 1);
      state.expandedProjects.add(projRes.value.id);
      state.loading = false;
      renderFySelect();
      renderFocusChip();
      renderWorkspace();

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
    } else {
      state.focusedProject = null;
      state.loading = false;
      renderFySelect();
      renderFocusChip();
      renderWorkspace();
      showToast('warning', 'Focused project was not found. Showing portfolio view.');
    }

    if (window.location.hash.includes('?')) {
      window.history.replaceState(null, '', '#/gantt');
    }
  };

  return {
    id: 'gantt',

    async mount(container, ctx) {
      rootContainer = container;
      navCtx = ctx;
      mounted = true;
      cleanups = [];
      openPopoverKey = null;
      pendingAutoScrollToday = false;
      state.focusedProject = null;
      state.role = ctx?.getRole ? ctx.getRole() : 'admin';
      state.zoom = 'month';

      container.innerHTML = createWorkspaceMarkup();
      hydrateToolbarIcons();
      applyLeftPaneWidth(readPersistedLeftPaneWidth(), { save: false });
      syncZoomToggleUI();
      bindViewEvents();

      try {
        state.meta = await projectsApi.getMeta();
        if (!mounted) return;
        state.currentFiscalYear = state.meta.currentFiscalYear;
        state.filters = initSharedFilters(state.currentFiscalYear);

        const searchInput = q('#search-input');
        const searchClear = q('#search-clear');
        const searchField = q('#gantt-search-outlined-field');
        const syncedSearch = state.filters.search || '';
        if (searchInput) searchInput.value = syncedSearch;
        searchClear?.classList.toggle('hidden', !syncedSearch);
        searchField?.classList.toggle('has-value', Boolean(syncedSearch));
        const groupSel = q('#group-select');
        if (groupSel) groupSel.value = state.groupBy;

        state.engagements = await projectsApi.getEngagements();
        if (!mounted) return;
        renderFySelect();
        renderMultiFilters();
        renderFocusChip();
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
      reconcileOpenDrawerRole(newRole);
      renderWorkspace();
    },

    unmount() {
      mounted = false;
      state.focusedProject = null;
      clearTimeout(searchTimer);
      clearTimeout(focusTimer);
      focusTimer = null;
      if (activeDragCleanup) {
        activeDragCleanup();
        activeDragCleanup = null;
      }
      document.body.classList.remove('gantt-resizing');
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
      navCtx = null;
    },
  };
}

export const ganttView = createGanttView();
