// Resources Module View (#/resources) — Actuals, Utilization & Epic Compliance Exceptions

import { Icons } from '../../shared/icons.js';
import { escapeHtml } from '../../shared/ui.js';
import { showToasterAlert } from '../../shared/alerts.js';
import {
  bindDateRangeControls,
  closeActiveDateRangePopover,
  renderOutlinedDateRange,
} from '../../shared/dateRange.js';
import { fetchResourcesDashboard } from './api.js';
import { openImportCsvModal, openImportHistoryModal } from './modals.js';

const TAB_ORDER = ['people', 'effort', 'exceptions'];

function fmtHours(val) {
  return Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function fmtPct(val) {
  return `${Number(val || 0).toFixed(1)}%`;
}

function bandMeta(band) {
  if (band === 'over') return { label: 'Over-capacity', cls: 'res-band-over', badge: 'badge-error' };
  if (band === 'healthy') return { label: 'Healthy', cls: 'res-band-healthy', badge: 'badge-success' };
  return { label: 'Under-utilized', cls: 'res-band-under', badge: 'badge-warning' };
}

export const resourcesView = {
  id: 'resources',
  _container: null,
  _ctx: null,
  _data: null,
  _loading: false,
  _activeTab: 'people', // 'people' | 'effort' | 'exceptions'
  _sortKey: 'projectUtilizationPercent',
  _sortDir: 'desc',
  _searchTimer: null,
  _filters: {
    fiscalYear: 'all',
    startDate: '',
    endDate: '',
    projectKey: 'all',
    issueType: 'all',
    search: '',
    epicLink: '',
    includeLeavers: false,
  },

  mount(container, ctx) {
    this._container = container;
    this._ctx = ctx;
    this._loadData();
  },

  unmount() {
    closeActiveDateRangePopover();
    if (this._searchTimer) {
      clearTimeout(this._searchTimer);
      this._searchTimer = null;
    }
    const modalRoot = document.getElementById('modal-root');
    if (modalRoot) modalRoot.innerHTML = '';
    const confirmRoot = document.getElementById('confirm-root');
    if (confirmRoot) confirmRoot.innerHTML = '';
    if (this._container) this._container.innerHTML = '';
    this._container = null;
  },

  onRoleChange() {
    this._render();
  },

  async _loadData() {
    this._loading = true;
    this._render();
    try {
      this._data = await fetchResourcesDashboard(this._filters);
    } catch (err) {
      showToasterAlert('error', err.message || 'Failed to load Resources data.');
    } finally {
      this._loading = false;
      this._render();
    }
  },

  _sortedPeople() {
    const list = [...(this._data?.byPerson || [])];
    const key = this._sortKey;
    const dir = this._sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (typeof av === 'string') return av.localeCompare(bv) * dir;
      return ((av || 0) - (bv || 0)) * dir;
    });
    return list;
  },

  _ariaSort(key) {
    if (this._sortKey !== key) return 'none';
    return this._sortDir === 'asc' ? 'ascending' : 'descending';
  },

  _renderHeader(isAdmin, data) {
    return `
      <div class="res-header">
        <div class="res-header-left">
          <h2 class="res-page-title">Resources &amp; Utilization</h2>
        </div>
        <div class="res-header-actions">
          ${
            isAdmin
              ? `
                <button type="button" class="btn btn-outline btn-sm" id="res-history-btn">
                  ${Icons.history()} Import History${data?.batchCount ? ` <span class="res-count-pill">${data.batchCount}</span>` : ''}
                </button>
                <button type="button" class="btn btn-primary btn-sm" id="res-import-btn">
                  ${Icons.upload()} Import Tempo CSV
                </button>
              `
              : ''
          }
        </div>
      </div>`;
  },

  _hasActiveFilters() {
    const f = this._filters;
    return Boolean(
      f.fiscalYear !== 'all' ||
        f.startDate ||
        f.endDate ||
        f.projectKey !== 'all' ||
        f.issueType !== 'all' ||
        f.search.trim() ||
        f.epicLink ||
        f.includeLeavers
    );
  },

  _renderFilters(data) {
    const opts = data?.filterOptions || { projectKeys: [], issueTypes: [], fiscalYears: [] };
    const f = this._filters;
    const hasActiveFilters = this._hasActiveFilters();

    return `
      <section class="res-filter-bar" aria-label="Resources filters">
        <div class="res-filter-group">
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="res-fy-select">Fiscal Year</label>
              <select id="res-fy-select" class="outlined-select">
                <option value="all" ${f.fiscalYear === 'all' ? 'selected' : ''}>All FYs</option>
                ${opts.fiscalYears
                  .map((fy) => `<option value="${escapeHtml(fy)}" ${f.fiscalYear === fy ? 'selected' : ''}>${escapeHtml(fy)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="res-filter-group res-filter-daterange">
          ${renderOutlinedDateRange({
            id: 'res-date-range',
            label: 'Work Date Range',
            required: false,
            startDate: f.startDate,
            endDate: f.endDate,
          })}
        </div>

        <div class="res-filter-group">
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="res-project-select">Jira Project</label>
              <select id="res-project-select" class="outlined-select">
                <option value="all" ${f.projectKey === 'all' ? 'selected' : ''}>All Projects</option>
                ${opts.projectKeys
                  .map((pk) => `<option value="${escapeHtml(pk)}" ${f.projectKey === pk ? 'selected' : ''}>${escapeHtml(pk)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="res-filter-group">
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="res-type-select">Issue Type</label>
              <select id="res-type-select" class="outlined-select">
                <option value="all" ${f.issueType === 'all' ? 'selected' : ''}>All Types</option>
                ${opts.issueTypes
                  .map((it) => `<option value="${escapeHtml(it)}" ${f.issueType === it ? 'selected' : ''}>${escapeHtml(it)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="res-filter-group res-filter-search">
          <div class="outlined-field ${f.search ? 'has-value' : ''}">
            <div class="outlined-box">
              <label class="outlined-label" for="res-search-input">Search person, issue, or epic</label>
              <input type="text" id="res-search-input" class="outlined-input" value="${escapeHtml(f.search)}" />
              <span class="outlined-trailing-icon" aria-hidden="true">${Icons.search()}</span>
            </div>
          </div>
        </div>

        <div class="res-filter-actions">
          <label class="ds-checkbox-label res-leavers-toggle" for="res-include-leavers">
            <span class="ds-checkbox-halo">
              <input type="checkbox" id="res-include-leavers" ${f.includeLeavers ? 'checked' : ''} />
            </span>
            <span>Include leavers?</span>
          </label>
          <button type="button" id="res-reset-filters" class="btn btn-label btn-sm res-reset-btn" ${hasActiveFilters ? '' : 'disabled'}>${Icons.reset()} Reset</button>
        </div>
      </section>`;
  },

  _renderActiveEpicChip() {
    const epic = this._filters.epicLink;
    if (!epic) return '';
    const safeEpic = escapeHtml(epic);
    return `
      <div class="res-active-chips-row" role="region" aria-label="Active Epic filter">
        <span class="res-active-chips-label">Active filter:</span>
        <button
          type="button"
          id="res-epic-chip"
          class="ds-filter-chip is-selected"
          title="Epic: ${safeEpic}"
          aria-label="Remove Epic filter: ${safeEpic}"
        >
          <span class="ds-filter-chip-label">Epic: ${safeEpic}</span>
          <span class="ds-filter-chip-close" aria-hidden="true">${Icons.dismiss()}</span>
        </button>
      </div>`;
  },

  _renderComplianceBanner(kpis) {
    const issueCount = kpis?.complianceIssueCount ?? kpis?.epicExceptionCount ?? 0;
    const issueHours = kpis?.complianceIssueHours ?? kpis?.epicExceptionHours ?? 0;
    const issuePeople = kpis?.complianceIssuePeople ?? kpis?.epicExceptionPeople ?? 0;
    if (!kpis || issueCount <= 0) return '';
    return `
      <div class="res-compliance-banner" role="alert">
        <div class="res-compliance-left">
          <span class="res-compliance-icon" aria-hidden="true">${Icons.warning()}</span>
          <div>
            <strong>Compliance Alert:</strong>
            ${issueCount} time ${issueCount === 1 ? 'entry' : 'entries'} (${fmtHours(issueHours)} h) logged directly on <code>Epic</code> tickets by ${issuePeople} ${issuePeople === 1 ? 'resource' : 'resources'}.
          </div>
        </div>
        <button type="button" class="btn btn-danger-outline btn-sm" id="res-jump-exceptions">View Exceptions</button>
      </div>`;
  },

  _renderKpis(kpis, range) {
    const band = bandMeta(kpis.utilizationBand);
    const issueCount = kpis.complianceIssueCount ?? kpis.epicExceptionCount ?? 0;
    const issueHours = kpis.complianceIssueHours ?? kpis.epicExceptionHours ?? 0;
    const issuePeople = kpis.complianceIssuePeople ?? kpis.epicExceptionPeople ?? 0;
    const hasIssues = issueCount > 0;
    return `
      <section class="res-kpi-grid" aria-label="Resources KPI Summary">
        <article class="res-kpi-card">
          <div class="res-kpi-label">Total Hours Logged</div>
          <div class="res-kpi-value">${fmtHours(kpis.totalHours)} <span class="res-kpi-unit">h</span></div>
          <div class="res-kpi-sub">Project ${fmtHours(kpis.projectHours)} h + BTL ${fmtHours(kpis.btlHours)} h</div>
        </article>

        <article class="res-kpi-card">
          <div class="res-kpi-label">Active Resources</div>
          <div class="res-kpi-value">${kpis.activeResources}</div>
          <div class="res-kpi-sub">${fmtHours(range.capacityHoursPerPerson)} h capacity / person</div>
        </article>

        <article class="res-kpi-card">
          <div class="res-kpi-label">Project Utilization</div>
          <div class="res-kpi-value-row">
            <span class="res-kpi-value">${fmtPct(kpis.projectUtilizationPercent)}</span>
            <span class="subtle-label ${band.badge}">${band.label}</span>
          </div>
          <div class="res-kpi-sub">Excludes Below The Line (${fmtHours(kpis.totalCapacityHours)} h team cap)</div>
        </article>

        <article class="res-kpi-card">
          <div class="res-kpi-label">Below The Line Hours</div>
          <div class="res-kpi-value">${fmtHours(kpis.btlHours)} <span class="res-kpi-unit">h</span></div>
          <div class="res-kpi-sub">${kpis.btlRowCount} entries · Holidays / Leaves / Overhead</div>
        </article>

        <article class="res-kpi-card ${hasIssues ? 'res-kpi-danger' : 'res-kpi-ok'}">
          <div class="res-kpi-label">Compliance Issues</div>
          <div class="res-kpi-value">${issueCount}</div>
          <div class="res-kpi-sub">${hasIssues ? `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'} · ${fmtHours(issueHours)} h · ${issuePeople} ${issuePeople === 1 ? 'resource' : 'resources'}` : 'No compliance issues'}</div>
        </article>
      </section>`;
  },

  _renderPeopleTab() {
    const people = this._sortedPeople();
    const periodWeekdays = Number(this._data?.activeDateRange?.weekdays || 0);
    const sortArrow = (k) => (this._sortKey === k ? (this._sortDir === 'asc' ? ' ▲' : ' ▼') : '');
    if (!people.length) {
      return '<div class="res-empty-inline">No worklogs match the current filters.</div>';
    }
    return `
      <div class="res-table-wrap">
        <table class="res-table">
          <thead>
            <tr>
              <th aria-sort="${this._ariaSort('fullName')}"><button type="button" class="res-sort-btn" data-sort="fullName">Resource${sortArrow('fullName')}</button></th>
              <th class="num" aria-sort="${this._ariaSort('projectHours')}"><button type="button" class="res-sort-btn" data-sort="projectHours">Project Hrs${sortArrow('projectHours')}</button></th>
              <th class="num" aria-sort="${this._ariaSort('btlHours')}"><button type="button" class="res-sort-btn" data-sort="btlHours">Below The Line${sortArrow('btlHours')}</button></th>
              <th class="num" aria-sort="${this._ariaSort('totalHours')}"><button type="button" class="res-sort-btn" data-sort="totalHours">Total Hrs${sortArrow('totalHours')}</button></th>
              <th class="num" aria-sort="${this._ariaSort('loggedCapacityHours')}"><button type="button" class="res-sort-btn" data-sort="loggedCapacityHours" title="Sort by logged-day capacity">Capacity${sortArrow('loggedCapacityHours')}</button></th>
              <th class="res-util-col" aria-sort="${this._ariaSort('projectUtilizationPercent')}"><button type="button" class="res-sort-btn" data-sort="projectUtilizationPercent">Project Utilization${sortArrow('projectUtilizationPercent')}</button></th>
              <th class="num" aria-sort="${this._ariaSort('epicExceptionCount')}"><button type="button" class="res-sort-btn" data-sort="epicExceptionCount">Exceptions${sortArrow('epicExceptionCount')}</button></th>
            </tr>
          </thead>
          <tbody>
            ${people
              .map((p) => {
                const b = bandMeta(p.utilizationBand);
                const barWidth = Math.min(100, Math.max(0, p.projectUtilizationPercent));
                const ariaMax = Math.max(100, Math.ceil(p.projectUtilizationPercent));
                const loggedDays = Number(p.loggedDays || 0);
                const loggedCap = Number(p.loggedCapacityHours ?? 0);
                const periodCap = Number(p.capacityHours ?? 0);
                const isZero = loggedCap === 0 && periodCap === 0;
                const isPartial = periodCap > 0 && loggedCap < periodCap;
                const isAbove = loggedCap > periodCap;
                const capStateCls = [
                  'res-cap-cell',
                  isZero ? 'is-zero' : '',
                  isPartial ? 'is-partial' : '',
                  isAbove ? 'is-above' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                const tooltipText = `${loggedDays} of ${periodWeekdays} ${periodWeekdays === 1 ? 'weekday' : 'weekdays'} with entries`;
                const ariaLabel = `Logged capacity ${fmtHours(loggedCap)} hours of ${fmtHours(periodCap)} hours period capacity (${tooltipText})`;
                return `
                  <tr>
                    <td>
                      <div class="res-person-name">${escapeHtml(p.fullName)}</div>
                      <div class="res-person-email">${escapeHtml(p.username)}</div>
                    </td>
                    <td class="num"><strong>${fmtHours(p.projectHours)} h</strong></td>
                    <td class="num res-muted-cell">${fmtHours(p.btlHours)} h</td>
                    <td class="num">${fmtHours(p.totalHours)} h</td>
                    <td class="num">
                      <span class="${capStateCls}" tabindex="0" title="${escapeHtml(tooltipText)}" aria-label="${escapeHtml(ariaLabel)}">${isPartial ? '<span class="res-cap-dot" aria-hidden="true"></span>' : ''}<span class="res-cap-logged">${fmtHours(loggedCap)}h</span><span class="res-cap-sep" aria-hidden="true">/</span><span class="res-cap-period">${fmtHours(periodCap)}h</span></span>
                    </td>
                    <td>
                      <div class="res-util-cell">
                        <div class="res-util-top">
                          <strong>${fmtPct(p.projectUtilizationPercent)}</strong>
                          <span class="subtle-label ${b.badge}">${b.label}</span>
                        </div>
                        <div class="res-util-track" role="progressbar" aria-label="Project utilization for ${escapeHtml(p.fullName)}" aria-valuenow="${p.projectUtilizationPercent}" aria-valuemin="0" aria-valuemax="${ariaMax}" aria-valuetext="${fmtPct(p.projectUtilizationPercent)} (${b.label})">
                          <div class="res-util-fill ${b.cls}" style="width: ${barWidth}%"></div>
                        </div>
                      </div>
                    </td>
                    <td class="num">
                      ${
                        p.epicExceptionCount > 0
                          ? `<span class="subtle-label badge-error" title="${fmtHours(p.epicExceptionHours)} h logged on Epic">${p.epicExceptionCount} (${fmtHours(p.epicExceptionHours)}h)</span>`
                          : '<span class="res-muted-cell">—</span>'
                      }
                    </td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`;
  },

  _renderEffortTab(data) {
    const byEpic = data?.byEpic || [];
    const byProject = data?.byProject || [];
    if (!byEpic.length && !byProject.length) {
      return '<div class="res-empty-inline">No effort breakdown matches the current filters.</div>';
    }
    return `
      <div class="res-effort-grid">
        <div class="res-panel">
          <h3 class="res-panel-title">Effort by Epic Link (${byEpic.length})</h3>
          <div class="res-table-wrap">
            <table class="res-table">
              <thead>
                <tr>
                  <th>Epic Link</th>
                  <th>Project</th>
                  <th class="num">People</th>
                  <th class="num">Project Hrs</th>
                  <th class="num">BTL Hrs</th>
                  <th class="num">Total Hrs</th>
                  <th class="res-share-col">Share</th>
                </tr>
              </thead>
              <tbody>
                ${byEpic
                  .map((e) => {
                    const isNoEpic = e.epicLink === '(No Epic)';
                    const isActiveEpic = this._filters.epicLink === e.epicLink;
                    const btnClasses = [
                      'res-epic-link-btn',
                      isNoEpic ? 'is-no-epic' : '',
                      isActiveEpic ? 'is-active-epic' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    const ariaLabel = isNoEpic
                      ? 'Filter Utilization by Person by worklogs with no Epic'
                      : `Filter Utilization by Person by Epic: ${e.epicLink}`;
                    return `
                  <tr>
                    <td>
                      <button
                        type="button"
                        class="${btnClasses}"
                        data-epic-link="${escapeHtml(e.epicLink)}"
                        aria-label="${escapeHtml(ariaLabel)}"
                      >${escapeHtml(e.epicLink)}</button>
                    </td>
                    <td><span class="subtle-label badge-default">${escapeHtml(e.projectKey)}</span></td>
                    <td class="num">${e.resourceCount}</td>
                    <td class="num">${fmtHours(e.projectHours)} h</td>
                    <td class="num res-muted-cell">${fmtHours(e.btlHours)} h</td>
                    <td class="num"><strong>${fmtHours(e.totalHours)} h</strong></td>
                    <td>
                      <div class="res-share-cell">
                        <div class="res-share-track"><div class="res-share-fill" style="width:${Math.min(100, e.sharePercent)}%"></div></div>
                        <span>${fmtPct(e.sharePercent)}</span>
                      </div>
                    </td>
                  </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="res-panel">
          <h3 class="res-panel-title">Effort by Jira Project (${byProject.length})</h3>
          <div class="res-table-wrap">
            <table class="res-table">
              <thead>
                <tr>
                  <th>Project Key</th>
                  <th>Project Name</th>
                  <th class="num">People</th>
                  <th class="num">Project Hrs</th>
                  <th class="num">BTL Hrs</th>
                  <th class="num">Total Hrs</th>
                  <th class="res-share-col">Share</th>
                </tr>
              </thead>
              <tbody>
                ${byProject
                  .map(
                    (pr) => `
                  <tr>
                    <td><span class="subtle-label badge-info">${escapeHtml(pr.projectKey)}</span></td>
                    <td>${escapeHtml(pr.projectName)}</td>
                    <td class="num">${pr.resourceCount}</td>
                    <td class="num">${fmtHours(pr.projectHours)} h</td>
                    <td class="num res-muted-cell">${fmtHours(pr.btlHours)} h</td>
                    <td class="num"><strong>${fmtHours(pr.totalHours)} h</strong></td>
                    <td>
                      <div class="res-share-cell">
                        <div class="res-share-track"><div class="res-share-fill" style="width:${Math.min(100, pr.sharePercent)}%"></div></div>
                        <span>${fmtPct(pr.sharePercent)}</span>
                      </div>
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  },

  _renderExceptionsTab(data) {
    const exceptions = data?.exceptions || [];
    if (!exceptions.length) {
      return `
        <div class="res-empty-ok">
          <span class="subtle-label badge-success">${Icons.badgeCheck()} Compliant</span>
          <p>No <code>Epic</code> clocking violations found for the selected filters.</p>
        </div>`;
    }
    return `
      <div class="res-table-wrap">
        <table class="res-table">
          <thead>
            <tr>
              <th>Work Date</th>
              <th>Resource</th>
              <th>Issue Key</th>
              <th>Issue Summary</th>
              <th>Project</th>
              <th class="num">Hours</th>
              <th>Work Description</th>
            </tr>
          </thead>
          <tbody>
            ${exceptions
              .map(
                (ex) => `
              <tr>
                <td class="res-mono">${escapeHtml(ex.workDate)}</td>
                <td>
                  <div class="res-person-name">${escapeHtml(ex.fullName)}</div>
                  <div class="res-person-email">${escapeHtml(ex.username)}</div>
                </td>
                <td><span class="subtle-label badge-error res-mono">${escapeHtml(ex.issueKey)}</span></td>
                <td>${escapeHtml(ex.issueSummary)}</td>
                <td><span class="subtle-label badge-default">${escapeHtml(ex.projectKey)}</span></td>
                <td class="num"><strong>${fmtHours(ex.hours)} h</strong></td>
                <td class="res-desc-cell">${escapeHtml(ex.workDescription || '—')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  },

  _render() {
    if (!this._container) return;

    // Preserve search input focus & caret position across debounced reloads (UI-005)
    const activeEl = document.activeElement;
    const preserveSearch =
      activeEl && activeEl.id === 'res-search-input'
        ? {
            start: activeEl.selectionStart,
            end: activeEl.selectionEnd,
          }
        : null;

    const isAdmin = this._ctx?.getRole?.() === 'admin';
    const data = this._data;

    if (!data && this._loading) {
      this._container.innerHTML = `
        <div class="res-workspace">
          ${this._renderHeader(isAdmin, null)}
          <div class="res-empty-state">Loading Resources analytics…</div>
        </div>`;
      return;
    }

    const hasStoredData = (data?.totalStoredRows || 0) > 0;

    if (!hasStoredData) {
      this._container.innerHTML = `
        <div class="res-workspace">
          ${this._renderHeader(isAdmin, data)}
          <div class="res-empty-state">
            <div class="res-empty-icon">${Icons.users(36)}</div>
            <h3>No Tempo Worklogs Imported Yet</h3>
            <p>${
              isAdmin
                ? 'Upload a Jira Tempo CSV export to view weekly utilization, Below The Line breakdown, and Epic compliance callouts.'
                : 'No Jira Tempo worklog data has been uploaded by a PMO Admin yet.'
            }</p>
            ${
              isAdmin
                ? `<button type="button" class="btn btn-primary btn-sm" id="res-empty-import-btn">${Icons.upload()} Import Tempo CSV</button>`
                : ''
            }
          </div>
        </div>`;
      this._bindHeaderEvents(isAdmin);
      const emptyBtn = this._container.querySelector('#res-empty-import-btn');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', () =>
          openImportCsvModal({ onSuccess: () => this._loadData() })
        );
      }
      return;
    }

    const kpis = data.kpis;
    const issueCount = kpis.complianceIssueCount ?? kpis.epicExceptionCount ?? 0;
    let tabBody = '';
    if (this._activeTab === 'people') tabBody = this._renderPeopleTab();
    else if (this._activeTab === 'effort') tabBody = this._renderEffortTab(data);
    else tabBody = this._renderExceptionsTab(data);

    this._container.innerHTML = `
      <div class="res-workspace">
        ${this._renderHeader(isAdmin, data)}
        ${this._renderFilters(data)}
        ${this._renderActiveEpicChip()}
        ${this._renderComplianceBanner(kpis)}
        ${this._renderKpis(kpis, data.activeDateRange)}

        <section class="res-tabs-card ${this._loading ? 'is-loading' : ''}" aria-busy="${this._loading ? 'true' : 'false'}">
          <div class="res-tab-bar" role="tablist" aria-label="Resources views">
            <button type="button" role="tab" id="res-tab-people" aria-controls="res-tabpanel" class="res-tab-btn ${this._activeTab === 'people' ? 'active' : ''}" data-tab="people" aria-selected="${this._activeTab === 'people'}" tabindex="${this._activeTab === 'people' ? '0' : '-1'}">
              Utilization by Person <span class="res-tab-count">${data.byPerson.length}</span>
            </button>
            <button type="button" role="tab" id="res-tab-effort" aria-controls="res-tabpanel" class="res-tab-btn ${this._activeTab === 'effort' ? 'active' : ''}" data-tab="effort" aria-selected="${this._activeTab === 'effort'}" tabindex="${this._activeTab === 'effort' ? '0' : '-1'}">
              Effort by Epic &amp; Project <span class="res-tab-count">${data.byEpic.length}</span>
            </button>
            <button type="button" role="tab" id="res-tab-exceptions" aria-controls="res-tabpanel" class="res-tab-btn ${this._activeTab === 'exceptions' ? 'active' : ''} ${issueCount > 0 ? 'has-alert' : ''}" data-tab="exceptions" aria-selected="${this._activeTab === 'exceptions'}" tabindex="${this._activeTab === 'exceptions' ? '0' : '-1'}">
              Compliance Exceptions <span class="res-tab-count">${issueCount}</span>
            </button>
          </div>
          <div class="res-tab-content" role="tabpanel" id="res-tabpanel" aria-labelledby="res-tab-${this._activeTab}">
            ${tabBody}
          </div>
        </section>
      </div>`;

    this._bindHeaderEvents(isAdmin);
    this._bindFilterEvents();
    this._bindTabAndSortEvents();

    if (preserveSearch) {
      const nextSearch = this._container.querySelector('#res-search-input');
      if (nextSearch) {
        nextSearch.focus();
        try {
          nextSearch.setSelectionRange(preserveSearch.start, preserveSearch.end);
        } catch {
          // Ignore selection errors on unsupported input states
        }
      }
    }
  },

  _bindHeaderEvents(isAdmin) {
    if (!this._container) return;
    const importBtn = this._container.querySelector('#res-import-btn');
    if (importBtn) {
      importBtn.addEventListener('click', () =>
        openImportCsvModal({ onSuccess: () => this._loadData() })
      );
    }
    const historyBtn = this._container.querySelector('#res-history-btn');
    if (historyBtn) {
      historyBtn.addEventListener('click', () =>
        openImportHistoryModal({ isAdmin, onChanged: () => this._loadData() })
      );
    }
  },

  _bindFilterEvents() {
    if (!this._container) return;
    const fyEl = this._container.querySelector('#res-fy-select');
    const projEl = this._container.querySelector('#res-project-select');
    const typeEl = this._container.querySelector('#res-type-select');
    const searchEl = this._container.querySelector('#res-search-input');
    const leaversEl = this._container.querySelector('#res-include-leavers');
    const resetBtn = this._container.querySelector('#res-reset-filters');
    const epicChip = this._container.querySelector('#res-epic-chip');
    const jumpBtn = this._container.querySelector('#res-jump-exceptions');

    fyEl?.addEventListener('change', (e) => {
      this._filters.fiscalYear = e.target.value;
      this._loadData();
    });
    projEl?.addEventListener('change', (e) => {
      this._filters.projectKey = e.target.value;
      this._loadData();
    });
    typeEl?.addEventListener('change', (e) => {
      this._filters.issueType = e.target.value;
      this._loadData();
    });
    searchEl?.addEventListener('input', (e) => {
      this._filters.search = e.target.value;
      const field = searchEl.closest('.outlined-field');
      if (field) field.classList.toggle('has-value', Boolean(e.target.value));
      if (resetBtn) resetBtn.disabled = !this._hasActiveFilters();
      if (this._searchTimer) clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => this._loadData(), 280);
    });
    const clearEpicFilter = () => {
      this._filters.epicLink = '';
      this._loadData().then(() => {
        this._container?.querySelector(`#res-tab-${this._activeTab}`)?.focus();
      });
    };
    epicChip?.addEventListener('click', clearEpicFilter);
    epicChip?.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        clearEpicFilter();
      }
    });
    leaversEl?.addEventListener('change', (e) => {
      this._filters.includeLeavers = Boolean(e.target.checked);
      this._loadData();
    });
    resetBtn?.addEventListener('click', () => {
      if (this._searchTimer) {
        clearTimeout(this._searchTimer);
        this._searchTimer = null;
      }
      this._filters = {
        fiscalYear: 'all',
        startDate: '',
        endDate: '',
        projectKey: 'all',
        issueType: 'all',
        search: '',
        epicLink: '',
        includeLeavers: false,
      };
      this._loadData();
    });
    jumpBtn?.addEventListener('click', () => {
      this._activeTab = 'exceptions';
      this._render();
    });

    bindDateRangeControls(
      this._container,
      () => ({ startDate: this._filters.startDate, endDate: this._filters.endDate }),
      (_id, { startDate, endDate } = {}) => {
        this._filters.startDate = startDate || '';
        this._filters.endDate = endDate || '';
        this._loadData();
      }
    );
  },

  _bindTabAndSortEvents() {
    if (!this._container) return;
    const tabBar = this._container.querySelector('.res-tab-bar');
    this._container.querySelectorAll('.res-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._activeTab = btn.dataset.tab;
        this._render();
      });
    });

    tabBar?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const idx = TAB_ORDER.indexOf(this._activeTab);
      const nextIdx =
        e.key === 'ArrowRight'
          ? (idx + 1) % TAB_ORDER.length
          : (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      this._activeTab = TAB_ORDER[nextIdx];
      this._render();
      this._container?.querySelector(`#res-tab-${this._activeTab}`)?.focus();
    });

    this._container.querySelectorAll('.res-sort-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.sort;
        if (this._sortKey === key) {
          this._sortDir = this._sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          this._sortKey = key;
          this._sortDir = key === 'fullName' ? 'asc' : 'desc';
        }
        this._render();
      });
    });

    this._container.querySelectorAll('.res-epic-link-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const epicValue = btn.dataset.epicLink || '';
        if (!epicValue) return;
        this._filters.epicLink = epicValue;
        this._activeTab = 'people';
        this._loadData();
      });
    });
  },
};
