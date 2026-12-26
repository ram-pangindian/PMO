// Projects Module Card Catalog View (#/projects) — CR-011

import { showToasterAlert } from '../../shared/alerts.js';
import { closeActiveDateRangePopover, isDateRangePopoverOpen } from '../../shared/dateRange.js';
import { buildDynamicFyOptions } from '../../shared/fiscalYear.js';
import { Icons } from '../../shared/icons.js';
import { escapeHtml, ragBadgeHtml, statusBadgeClass } from '../../shared/ui.js';
import { projectsApi } from './api.js';
import {
  getFilterVersion,
  getSharedFilters,
  initSharedFilters,
  isSharedFiltersDefault,
  resetSharedFilters,
  setSharedFilter,
} from './filterStore.js';
import { openExcelImportModal, openProjectDrawer, reconcileOpenDrawerRole } from './modals.js';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${SHORT_MONTHS[m - 1]} ${String(d).padStart(2, '0')}, ${y}`;
}

function sortProjects(list, sortBy) {
  const copy = [...list];
  if (sortBy === 'start_asc') {
    copy.sort(
      (a, b) =>
        (a.plannedStartDate || '').localeCompare(b.plannedStartDate || '') ||
        (a.projectName || '').localeCompare(b.projectName || '', undefined, { sensitivity: 'base' })
    );
  } else if (sortBy === 'updated_desc') {
    copy.sort(
      (a, b) =>
        (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '') ||
        (a.projectName || '').localeCompare(b.projectName || '', undefined, { sensitivity: 'base' })
    );
  } else {
    copy.sort(
      (a, b) =>
        (a.projectName || '').localeCompare(b.projectName || '', undefined, { sensitivity: 'base' }) ||
        (a.projectCode || '').localeCompare(b.projectCode || '')
    );
  }
  return copy;
}

function createWorkspaceMarkup() {
  return `
    <div class="prj-workspace" id="prj-workspace">
      <div id="prj-error-banner" class="hidden"></div>

      <!-- Page Header Row (Matches #/resources) -->
      <header class="prj-header">
        <div class="prj-header-left">
          <h1 class="prj-page-title">Projects</h1>
        </div>
        <div class="prj-header-actions">
          <div class="export-menu-wrap">
            <button type="button" class="btn btn-outline btn-sm" id="prj-btn-export-trigger" aria-haspopup="menu" aria-expanded="false"></button>
            <div class="dropdown-popover export-popover hidden" id="prj-export-popover" role="menu" aria-label="Export to Excel options">
              <button type="button" class="popover-item" role="menuitem" id="prj-btn-export-filtered">
                <span class="popover-item-title">Export Filtered View</span>
                <span class="popover-item-sub" id="prj-export-filtered-count">0 matching project(s)</span>
              </button>
              <button type="button" class="popover-item" role="menuitem" id="prj-btn-export-all">
                <span class="popover-item-title">Export All Projects</span>
                <span class="popover-item-sub" id="prj-export-all-count">0 total project(s)</span>
              </button>
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="prj-btn-import-excel"></button>
          <button type="button" class="btn btn-primary btn-sm" id="prj-btn-new-project"></button>
        </div>
      </header>

      <!-- Outlined Filter Card (Matches #/resources Style — Outlined 44px Controls) -->
      <section class="prj-filter-card" aria-label="Projects catalog filters and search">
        <div class="prj-filter-row" id="prj-filter-cluster">
          <div class="prj-filter-fy">
            <div class="outlined-field has-value">
              <div class="outlined-box">
                <label class="outlined-label" for="prj-fy-select">Fiscal Year</label>
                <select id="prj-fy-select" class="outlined-select" aria-label="Filter by Fiscal Year"></select>
              </div>
              <div class="outlined-helper"></div>
            </div>
          </div>

          <div class="multi-filter-wrap prj-filter-item" data-filter="sbu"></div>
          <div class="multi-filter-wrap prj-filter-item" data-filter="technology"></div>
          <div class="multi-filter-wrap prj-filter-item" data-filter="chargingType"></div>
          <div class="multi-filter-wrap prj-filter-item prj-filter-engagement" data-filter="clientEngagementId"></div>
          <div class="multi-filter-wrap prj-filter-item" data-filter="status"></div>
          <div class="multi-filter-wrap prj-filter-item" data-filter="ragHealth"></div>

          <button type="button" class="btn btn-label btn-sm prj-reset-btn" id="prj-btn-reset-filters" disabled></button>
        </div>

        <div class="prj-search-sort-row">
          <div class="prj-search-field" role="search">
            <div class="outlined-field" id="prj-search-outlined-field">
              <div class="outlined-box prj-search-box">
                <span class="prj-search-leading" id="prj-search-icon" aria-hidden="true"></span>
                <label class="outlined-label" for="prj-search-input">Search code, project, client, or owner</label>
                <input
                  type="text"
                  id="prj-search-input"
                  class="outlined-input prj-search-input"
                  aria-label="Search projects by code, name, client engagement, or owner"
                />
                <button type="button" class="search-clear hidden" id="prj-search-clear" aria-label="Clear search"></button>
              </div>
              <div class="outlined-helper"></div>
            </div>
          </div>

          <div class="prj-sort-field">
            <div class="outlined-field has-value">
              <div class="outlined-box">
                <label class="outlined-label" for="prj-sort-select">Sort by</label>
                <select id="prj-sort-select" class="outlined-select" aria-label="Sort projects">
                  <option value="name_asc">Project Name (A–Z)</option>
                  <option value="start_asc">Planned Start Date</option>
                  <option value="updated_desc">Recently Updated</option>
                </select>
              </div>
              <div class="outlined-helper"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- Project Cards Grid / Empty State -->
      <div id="prj-catalog-region" aria-live="polite"></div>

      <!-- Pagination Bar -->
      <nav class="prj-pagination hidden" id="prj-pagination" aria-label="Projects pagination"></nav>
    </div>`;
}

export function createProjectsView() {
  let rootContainer = null;
  let navCtx = null;
  let openPopoverKey = null;
  let searchTimer = null;
  let cleanups = [];
  let mounted = false;
  let lastSyncedVersion = -1;

  const state = {
    meta: null,
    engagements: [],
    projects: [],
    totalCount: 0,
    loading: true,
    loadError: '',
    role: 'admin',
    currentFiscalYear: 'FY27',
    sortBy: 'name_asc',
    pageSize: 12,
    page: 1,
    filters: getSharedFilters(),
  };

  const q = (sel) => (rootContainer ? rootContainer.querySelector(sel) : null);
  const qa = (sel) => (rootContainer ? rootContainer.querySelectorAll(sel) : []);

  const showToast = (type, message) => {
    showToasterAlert({ variant: type, message });
  };

  const hasNonDefaultFilters = () => !isSharedFiltersDefault(state.currentFiscalYear);

  const hydrateToolbarIcons = () => {
    q('#prj-search-icon').innerHTML = Icons.search();
    q('#prj-search-clear').innerHTML = Icons.dismiss();
    q('#prj-btn-export-trigger').innerHTML = `${Icons.download()} Export Excel ${Icons.chevronDown()}`;
    q('#prj-btn-import-excel').innerHTML = `${Icons.upload()} Import Excel`;
    q('#prj-btn-new-project').innerHTML = `${Icons.add()} New Project`;
    q('#prj-btn-reset-filters').innerHTML = `${Icons.reset()} Reset`;
  };

  const updateToolbarRoleControls = () => {
    const isAdmin = state.role === 'admin';
    q('#prj-btn-new-project')?.classList.toggle('hidden', !isAdmin);
    q('#prj-btn-import-excel')?.classList.toggle('hidden', !isAdmin);
  };

  const renderFySelect = () => {
    const fySelect = q('#prj-fy-select');
    if (!fySelect) return;
    const fyOpts = buildDynamicFyOptions(state.currentFiscalYear, state.projects);
    fySelect.innerHTML = [
      `<option value="ALL" ${state.filters.fiscalYear === 'ALL' ? 'selected' : ''}>All FYs</option>`,
      ...fyOpts.map(
        (o) =>
          `<option value="${escapeHtml(o.value)}" ${state.filters.fiscalYear === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
      ),
    ].join('');
  };

  const MULTI_FILTER_META = () => ({
    sbu: { label: 'SBU', options: (state.meta?.sbus || []).map((v) => ({ value: v, label: v })) },
    technology: {
      label: 'Technology',
      options: (state.meta?.technologies || []).map((v) => ({ value: v, label: v })),
    },
    chargingType: {
      label: 'Charging Type',
      options: (state.meta?.chargingTypes || []).map((v) => ({ value: v, label: v })),
    },
    clientEngagementId: {
      label: 'Client Engagement',
      searchable: true,
      options: state.engagements.map((e) => ({ value: e.id, label: e.name })),
    },
    status: {
      label: 'Status',
      options: (state.meta?.statuses || []).map((v) => ({ value: v, label: v })),
    },
    ragHealth: {
      label: 'RAG Health',
      options: (state.meta?.ragHealths || []).map((v) => ({ value: v, label: v })),
    },
  });

  const renderMultiFilters = () => {
    const configs = MULTI_FILTER_META();
    qa('.multi-filter-wrap').forEach((wrap) => {
      const key = wrap.dataset.filter;
      const cfg = configs[key];
      if (!cfg) return;
      const selected = state.filters[key] || [];
      const isOpen = openPopoverKey === key;

      let displayValue = 'All';
      let valueToneClass = 'is-all';
      if (selected.length === 1) {
        const match = cfg.options.find((o) => o.value === selected[0]);
        displayValue = match ? match.label : selected[0];
        valueToneClass = 'is-single';
      } else if (selected.length > 1) {
        displayValue = `${selected.length} selected`;
        valueToneClass = 'is-multi';
      }

      wrap.innerHTML = `
        <div class="outlined-field has-value ${isOpen ? 'is-focused' : ''} ${selected.length ? 'has-active' : ''}">
          <button type="button" class="outlined-box prj-multi-trigger" aria-haspopup="listbox" aria-expanded="${isOpen}" aria-label="${escapeHtml(cfg.label)}: ${escapeHtml(displayValue)}">
            <span class="outlined-label">${escapeHtml(cfg.label)}</span>
            <span class="prj-multi-value ${valueToneClass}">${escapeHtml(displayValue)}</span>
            <span class="outlined-trailing-icon" aria-hidden="true">${Icons.chevronDown()}</span>
          </button>
          <div class="outlined-helper"></div>
        </div>
        ${
          isOpen
            ? `<div class="dropdown-popover" role="listbox" aria-multiselectable="true">
                ${
                  cfg.searchable
                    ? `<input type="text" class="filter-search-input" placeholder="Search ${escapeHtml(cfg.label)}..." aria-label="Search ${escapeHtml(cfg.label)}" />`
                    : ''
                }
                <div class="filter-options-list">
                  ${
                    cfg.options.length === 0
                      ? '<div class="filter-option" style="color:var(--color-text-muted)">No options yet</div>'
                      : cfg.options
                          .map(
                            (opt) => `
                        <label class="filter-option" data-label="${escapeHtml(opt.label.toLowerCase())}">
                          <input type="checkbox" value="${escapeHtml(opt.value)}" ${selected.includes(opt.value) ? 'checked' : ''} />
                          <span>${escapeHtml(opt.label)}</span>
                        </label>`
                          )
                          .join('')
                  }
                </div>
              </div>`
            : ''
        }`;

      wrap.querySelector('.prj-multi-trigger').addEventListener('click', (e) => {
        e.stopPropagation();
        openPopoverKey = openPopoverKey === key ? null : key;
        q('#prj-export-popover')?.classList.add('hidden');
        renderMultiFilters();
      });

      if (isOpen) {
        const pop = wrap.querySelector('.dropdown-popover');
        pop.addEventListener('click', (e) => e.stopPropagation());
        const searchIn = pop.querySelector('.filter-search-input');
        if (searchIn) {
          searchIn.focus();
          searchIn.addEventListener('input', () => {
            const qStr = searchIn.value.trim().toLowerCase();
            pop.querySelectorAll('.filter-option[data-label]').forEach((lbl) => {
              lbl.style.display = lbl.dataset.label.includes(qStr) ? 'flex' : 'none';
            });
          });
        }
        pop.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          cb.addEventListener('change', () => {
            const val = cb.value;
            const currentArr = state.filters[key] || [];
            const nextArr = cb.checked
              ? currentArr.includes(val)
                ? currentArr
                : [...currentArr, val]
              : currentArr.filter((x) => x !== val);
            state.filters = setSharedFilter(key, nextArr);
            lastSyncedVersion = getFilterVersion();
            state.page = 1;
            renderMultiFilters();
            loadProjects();
          });
        });
      }
    });

    const resetBtn = q('#prj-btn-reset-filters');
    if (resetBtn) resetBtn.disabled = !hasNonDefaultFilters();
  };

  const openProjectById = (projectId) => {
    const project = state.projects.find((p) => p.id === projectId);
    if (!project) return;
    openProjectDrawer({
      project,
      mode: state.role === 'admin' ? 'edit' : 'readonly',
      meta: state.meta,
      engagements: state.engagements,
      onSaved: refreshAll,
      onDeleted: refreshAll,
      onToast: showToast,
    });
  };

  const resetAllFilters = () => {
    clearTimeout(searchTimer);
    state.filters = resetSharedFilters(state.currentFiscalYear);
    lastSyncedVersion = getFilterVersion();
    state.page = 1;
    const searchInput = q('#prj-search-input');
    const searchClear = q('#prj-search-clear');
    if (searchInput) searchInput.value = '';
    if (searchClear) searchClear.classList.add('hidden');
    q('#prj-search-outlined-field')?.classList.remove('has-value');
    openPopoverKey = null;
    renderFySelect();
    renderMultiFilters();
    loadProjects();
  };

  const renderSkeletonGrid = () => `
    <div class="prj-grid" aria-busy="true" aria-label="Loading projects">
      ${Array.from({ length: 12 })
        .map(
          () => `
        <article class="prj-card is-skeleton" aria-hidden="true">
          <div class="prj-card-top">
            <span class="skeleton-bar" style="width:76px;height:20px;"></span>
            <span class="skeleton-bar" style="width:92px;height:20px;"></span>
          </div>
          <span class="skeleton-bar" style="width:88%;height:18px;"></span>
          <span class="skeleton-bar" style="width:65%;height:14px;"></span>
          <span class="skeleton-bar" style="width:52%;height:12px;"></span>
          <div class="prj-card-tags">
            <span class="skeleton-bar" style="width:54px;height:20px;"></span>
            <span class="skeleton-bar" style="width:48px;height:20px;"></span>
            <span class="skeleton-bar" style="width:68px;height:20px;"></span>
          </div>
          <div class="prj-card-progress">
            <span class="skeleton-bar" style="width:100%;height:6px;"></span>
          </div>
          <div class="prj-card-footer">
            <span class="skeleton-bar" style="width:64px;height:14px;"></span>
            <span class="skeleton-bar" style="width:110px;height:30px;"></span>
          </div>
        </article>`
        )
        .join('')}
    </div>`;

  const renderCardHtml = (p) => {
    const isCancelled = p.status === 'Cancelled';
    const ragLower = String(p.ragHealth || 'green').toLowerCase();
    const ragClass =
      ragLower === 'red' ? 'prj-rag-red' : ragLower === 'amber' ? 'prj-rag-amber' : 'prj-rag-green';
    const pct = Math.max(0, Math.min(100, Number(p.progressPercent || 0)));
    const progressColorClass =
      isCancelled
        ? 'is-cancelled'
        : p.status === 'Completed' || pct === 100
          ? 'is-complete'
          : '';
    const clientName = p.clientEngagement?.name || '';
    const ownerName = (p.projectOwner || '').trim();
    const tags = [p.sbu, p.technology, p.chargingType].filter(Boolean);
    const detailCue = state.role === 'admin' ? 'View / Edit' : 'View Details';

    return `
      <article class="prj-card ${ragClass} ${isCancelled ? 'is-cancelled' : ''}" data-project-id="${escapeHtml(p.id)}">
        <div class="prj-card-top">
          <span class="prj-code-pill">${escapeHtml(p.projectCode)}</span>
          <div class="prj-card-badges">
            <span class="subtle-label ${statusBadgeClass(p.status)}">${escapeHtml(p.status)}</span>
            ${ragBadgeHtml(p.ragHealth)}
          </div>
        </div>

        <h3 class="prj-card-title">
          <button type="button" class="prj-card-title-btn" data-open-project="${escapeHtml(p.id)}" title="${escapeHtml(p.projectName)}">
            ${escapeHtml(p.projectName)}
          </button>
        </h3>

        <div class="prj-card-sub">
          <div class="prj-card-client ${clientName ? '' : 'is-muted'}" title="${escapeHtml(clientName || 'No Client Engagement')}">
            ${escapeHtml(clientName || 'No Client Engagement')}
          </div>
          <div class="prj-card-owner ${ownerName ? '' : 'is-muted'}" title="${escapeHtml(ownerName || 'Unassigned')}">
            Owner: ${escapeHtml(ownerName || 'Unassigned')}
          </div>
        </div>

        <div class="prj-card-tags">
          ${tags.map((t) => `<span class="prj-meta-tag">${escapeHtml(t)}</span>`).join('')}
        </div>

        <div class="prj-card-progress">
          <div class="prj-progress-meta">
            <span class="prj-date-range" title="${escapeHtml(`${p.plannedStartDate} to ${p.plannedEndDate}`)}">
              ${Icons.calendar(13)} ${escapeHtml(formatShortDate(p.plannedStartDate))} – ${escapeHtml(formatShortDate(p.plannedEndDate))}
            </span>
            <span class="prj-pct-val">${pct}%</span>
          </div>
          <div class="prj-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Completion progress for ${escapeHtml(p.projectName)}">
            <div class="prj-progress-fill ${progressColorClass}" style="width: ${pct}%"></div>
          </div>
        </div>

        <div class="prj-card-footer">
          <span class="prj-card-detail-cue" aria-hidden="true">${detailCue}</span>
          <button type="button" class="btn btn-outline btn-sm prj-card-gantt-btn" data-jump-gantt="${escapeHtml(p.id)}" aria-label="Jump to Gantt for ${escapeHtml(p.projectName)}">
            ${Icons.gantt(14)} Jump to Gantt
          </button>
        </div>
      </article>`;
  };

  const renderWorkspace = () => {
    const region = q('#prj-catalog-region');
    const paginationEl = q('#prj-pagination');
    const errorEl = q('#prj-error-banner');
    if (!region || !paginationEl) return;

    if (errorEl) {
      errorEl.classList.toggle('hidden', !state.loadError);
      errorEl.innerHTML = state.loadError
        ? `<div class="ds-alert ds-alert-banner ds-alert-error" role="alert">
             <div class="ds-alert-body">${escapeHtml(state.loadError)}</div>
             <button type="button" class="btn btn-outline btn-sm" id="prj-btn-retry">Retry</button>
           </div>`
        : '';
      errorEl.querySelector('#prj-btn-retry')?.addEventListener('click', () => loadProjects());
    }

    const fCount = q('#prj-export-filtered-count');
    const aCount = q('#prj-export-all-count');
    if (fCount) fCount.textContent = `${state.projects.length} matching project(s)`;
    if (aCount) aCount.textContent = `${state.totalCount} total project(s)`;

    if (state.loading) {
      region.innerHTML = renderSkeletonGrid();
      paginationEl.classList.add('hidden');
      return;
    }

    const isAdmin = state.role === 'admin';

    if (state.totalCount === 0) {
      region.innerHTML = `
        <section class="prj-empty-card">
          <div class="empty-state-box">
            <div class="empty-badge">${Icons.projects(24)}</div>
            <h3>No projects yet</h3>
            <p>${
              isAdmin
                ? 'Get started by creating your first project or importing an Excel portfolio workbook.'
                : 'There are currently no projects in the portfolio. Check back once a PMO Admin adds projects.'
            }</p>
            ${
              isAdmin
                ? `<div class="empty-actions">
                     <button type="button" class="btn btn-primary btn-sm" id="prj-empty-new">${Icons.add()} New Project</button>
                     <button type="button" class="btn btn-outline btn-sm" id="prj-empty-import">${Icons.upload()} Import Excel</button>
                   </div>`
                : ''
            }
          </div>
        </section>`;
      paginationEl.classList.add('hidden');

      region.querySelector('#prj-empty-new')?.addEventListener('click', () => {
        openProjectDrawer({
          project: null,
          mode: 'create',
          meta: state.meta,
          engagements: state.engagements,
          onSaved: refreshAll,
          onToast: showToast,
        });
      });
      region.querySelector('#prj-empty-import')?.addEventListener('click', () => {
        openExcelImportModal({ onImported: refreshAll, onToast: showToast });
      });
      return;
    }

    if (state.projects.length === 0) {
      region.innerHTML = `
        <section class="prj-empty-card">
          <div class="empty-state-box">
            <div class="empty-badge muted">${Icons.search()}</div>
            <h3>No projects match your filters</h3>
            <p>Try adjusting your search query or clearing one or more active filters.</p>
            <div class="empty-actions">
              <button type="button" class="btn btn-outline btn-sm" id="prj-empty-reset">${Icons.reset()} Reset Filters</button>
            </div>
          </div>
        </section>`;
      paginationEl.classList.add('hidden');
      region.querySelector('#prj-empty-reset')?.addEventListener('click', resetAllFilters);
      return;
    }

    const sorted = sortProjects(state.projects, state.sortBy);
    const totalFiltered = sorted.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;

    const startIdx = (state.page - 1) * state.pageSize;
    const pageItems = sorted.slice(startIdx, startIdx + state.pageSize);
    const startNum = startIdx + 1;
    const endNum = Math.min(startIdx + pageItems.length, totalFiltered);

    region.innerHTML = `<div class="prj-grid">${pageItems.map(renderCardHtml).join('')}</div>`;

    region.querySelectorAll('[data-open-project]').forEach((btn) => {
      btn.addEventListener('click', () => openProjectById(btn.dataset.openProject));
    });

    region.querySelectorAll('[data-jump-gantt]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const projectId = btn.dataset.jumpGantt;
        if (projectId && navCtx?.navigate) {
          navCtx.navigate('gantt', { focus: projectId });
        }
      });
    });

    paginationEl.classList.remove('hidden');
    paginationEl.innerHTML = `
      <div class="prj-page-size">
        <label for="prjPageSize" class="prj-page-size-label">Items per page:</label>
        <div class="prj-page-size-wrap">
          <select id="prjPageSize" class="prj-page-size-select" aria-label="Items per page">
            ${[12, 24, 48]
              .map(
                (sz) =>
                  `<option value="${sz}" ${state.pageSize === sz ? 'selected' : ''}>${sz}</option>`
              )
              .join('')}
          </select>
          <span class="prj-page-size-chevron" aria-hidden="true">${Icons.chevronDown()}</span>
        </div>
      </div>
      <div class="prj-page-range" aria-live="polite">${startNum} - ${endNum} of ${totalFiltered} Items</div>
      <div class="prj-page-nav">
        <button type="button" class="prj-page-btn" id="prj-page-prev" aria-label="Previous page" ${state.page <= 1 ? 'disabled aria-disabled="true"' : ''}>
          ${Icons.chevronLeft()}
        </button>
        <button type="button" class="prj-page-btn" id="prj-page-next" aria-label="Next page" ${state.page >= totalPages ? 'disabled aria-disabled="true"' : ''}>
          ${Icons.chevronRight()}
        </button>
      </div>`;

    paginationEl.querySelector('#prjPageSize').addEventListener('change', (e) => {
      state.pageSize = Number(e.target.value) || 12;
      state.page = 1;
      renderWorkspace();
    });
    paginationEl.querySelector('#prj-page-prev').addEventListener('click', () => {
      if (state.page > 1) {
        state.page -= 1;
        renderWorkspace();
        q('#prj-workspace')?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
    paginationEl.querySelector('#prj-page-next').addEventListener('click', () => {
      if (state.page < totalPages) {
        state.page += 1;
        renderWorkspace();
        q('#prj-workspace')?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  const loadProjects = async () => {
    state.loading = true;
    state.loadError = '';
    renderWorkspace();
    try {
      const data = await projectsApi.getProjects(state.filters);
      if (!mounted) return;
      state.projects = data.projects || [];
      state.totalCount = data.totalCount ?? state.projects.length;
      state.loading = false;
      renderFySelect();
      renderMultiFilters();
      renderWorkspace();
    } catch (err) {
      if (!mounted) return;
      state.loading = false;
      state.loadError = err.message || 'Unable to load projects. Please refresh or try again.';
      renderWorkspace();
    }
  };

  const refreshAll = async () => {
    try {
      state.engagements = await projectsApi.getEngagements();
    } catch {
      // Keep existing list on transient error
    }
    if (!mounted) return;
    renderMultiFilters();
    await loadProjects();
  };

  const bindViewEvents = () => {
    const searchInput = q('#prj-search-input');
    const searchClear = q('#prj-search-clear');
    const searchField = q('#prj-search-outlined-field');
    searchInput.addEventListener('input', () => {
      const val = searchInput.value;
      searchClear.classList.toggle('hidden', !val);
      searchField?.classList.toggle('has-value', Boolean(val));
      state.filters = setSharedFilter('search', val.trim());
      lastSyncedVersion = getFilterVersion();
      state.page = 1;
      const resetBtn = q('#prj-btn-reset-filters');
      if (resetBtn) resetBtn.disabled = !hasNonDefaultFilters();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        renderMultiFilters();
        loadProjects();
      }, 200);
    });
    searchClear.addEventListener('click', () => {
      clearTimeout(searchTimer);
      searchInput.value = '';
      searchClear.classList.add('hidden');
      searchField?.classList.remove('has-value');
      state.filters = setSharedFilter('search', '');
      lastSyncedVersion = getFilterVersion();
      state.page = 1;
      renderMultiFilters();
      loadProjects();
    });

    q('#prj-fy-select').addEventListener('change', (e) => {
      state.filters = setSharedFilter('fiscalYear', e.target.value);
      lastSyncedVersion = getFilterVersion();
      state.page = 1;
      renderMultiFilters();
      loadProjects();
    });

    q('#prj-sort-select').addEventListener('change', (e) => {
      state.sortBy = e.target.value || 'name_asc';
      state.page = 1;
      renderWorkspace();
    });

    q('#prj-btn-reset-filters').addEventListener('click', resetAllFilters);

    q('#prj-btn-new-project').addEventListener('click', () => {
      openProjectDrawer({
        project: null,
        mode: 'create',
        meta: state.meta,
        engagements: state.engagements,
        onSaved: refreshAll,
        onToast: showToast,
      });
    });

    q('#prj-btn-import-excel').addEventListener('click', () => {
      openExcelImportModal({ onImported: refreshAll, onToast: showToast });
    });

    const exportTrigger = q('#prj-btn-export-trigger');
    const exportMenu = q('#prj-export-popover');
    exportTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      openPopoverKey = null;
      renderMultiFilters();
      const willOpen = exportMenu.classList.contains('hidden');
      exportMenu.classList.toggle('hidden', !willOpen);
      exportTrigger.setAttribute('aria-expanded', String(willOpen));
    });
    exportMenu.addEventListener('click', (e) => e.stopPropagation());

    q('#prj-btn-export-filtered').addEventListener('click', async () => {
      exportMenu.classList.add('hidden');
      exportTrigger.setAttribute('aria-expanded', 'false');
      try {
        await projectsApi.exportExcel('filtered', state.filters);
        showToast('success', `Exported ${state.projects.length} filtered project(s) to Excel.`);
      } catch (err) {
        showToast('warning', err.message || 'Export failed. Please try again.');
      }
    });

    q('#prj-btn-export-all').addEventListener('click', async () => {
      exportMenu.classList.add('hidden');
      exportTrigger.setAttribute('aria-expanded', 'false');
      try {
        await projectsApi.exportExcel('all', state.filters);
        showToast('success', `Exported all ${state.totalCount} project(s) to Excel.`);
      } catch (err) {
        showToast('warning', err.message || 'Export failed. Please try again.');
      }
    });

    const onDocClick = () => {
      if (openPopoverKey) {
        openPopoverKey = null;
        renderMultiFilters();
      }
      exportMenu.classList.add('hidden');
      exportTrigger.setAttribute('aria-expanded', 'false');
    };

    const onDocKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isDateRangePopoverOpen()) {
          closeActiveDateRangePopover();
          return;
        }
        const cRoot = document.getElementById('confirm-root');
        const mRoot = document.getElementById('modal-root');
        if (cRoot?.innerHTML) {
          const cancelBtn = cRoot.querySelector('#tech-cancel, #del-cancel, #reopen-cancel');
          if (cancelBtn) cancelBtn.click();
          else cRoot.innerHTML = '';
        } else if (mRoot?.innerHTML) {
          const closeBtn = mRoot.querySelector('#drawer-close, #imp-close, #ro-close');
          if (closeBtn) closeBtn.click();
          else mRoot.innerHTML = '';
        } else if (openPopoverKey) {
          const closedKey = openPopoverKey;
          openPopoverKey = null;
          renderMultiFilters();
          q(`.multi-filter-wrap[data-filter="${closedKey}"] .prj-multi-trigger`)?.focus();
        }
        exportMenu.classList.add('hidden');
        exportTrigger.setAttribute('aria-expanded', 'false');
      }
    };

    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKeyDown);
    cleanups.push(
      () => document.removeEventListener('click', onDocClick),
      () => document.removeEventListener('keydown', onDocKeyDown)
    );
  };

  return {
    id: 'projects',

    async mount(container, ctx) {
      rootContainer = container;
      navCtx = ctx;
      mounted = true;
      cleanups = [];
      openPopoverKey = null;
      state.role = ctx?.getRole ? ctx.getRole() : 'admin';

      container.innerHTML = createWorkspaceMarkup();
      hydrateToolbarIcons();
      updateToolbarRoleControls();
      bindViewEvents();

      const sortSel = q('#prj-sort-select');
      if (sortSel) sortSel.value = state.sortBy;

      try {
        state.meta = await projectsApi.getMeta();
        if (!mounted) return;
        state.currentFiscalYear = state.meta.currentFiscalYear;
        state.filters = initSharedFilters(state.currentFiscalYear);
        const currentVersion = getFilterVersion();
        if (lastSyncedVersion !== -1 && currentVersion !== lastSyncedVersion) {
          state.page = 1;
        }
        lastSyncedVersion = currentVersion;

        const searchInput = q('#prj-search-input');
        const searchClear = q('#prj-search-clear');
        const searchField = q('#prj-search-outlined-field');
        const syncedSearch = state.filters.search || '';
        if (searchInput) searchInput.value = syncedSearch;
        searchClear?.classList.toggle('hidden', !syncedSearch);
        searchField?.classList.toggle('has-value', Boolean(syncedSearch));

        state.engagements = await projectsApi.getEngagements();
        if (!mounted) return;
        renderFySelect();
        renderMultiFilters();
        await loadProjects();
      } catch (err) {
        if (mounted) {
          state.loading = false;
          state.loadError = err.message || 'Unable to load projects. Please refresh or try again.';
          renderWorkspace();
        }
      }
    },

    onRoleChange(newRole) {
      state.role = newRole;
      updateToolbarRoleControls();
      reconcileOpenDrawerRole(newRole);
      renderWorkspace();
    },

    unmount() {
      mounted = false;
      clearTimeout(searchTimer);
      closeActiveDateRangePopover();
      for (const fn of cleanups) fn();
      cleanups = [];
      const mRoot = document.getElementById('modal-root');
      const cRoot = document.getElementById('confirm-root');
      if (mRoot) mRoot.innerHTML = '';
      if (cRoot) cRoot.innerHTML = '';
      if (rootContainer) rootContainer.innerHTML = '';
      rootContainer = null;
      navCtx = null;
    },
  };
}

export const projectsView = createProjectsView();
