import { buildTimelineScale } from './fiscalYear.js';
import { Icons } from './icons.js';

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
    default:
      return 'badge-default';
  }
}

export function ragBadgeHtml(rag) {
  const cls = rag === 'Green' ? 'badge-success' : rag === 'Amber' ? 'badge-warning' : 'badge-error';
  const dot = rag === 'Green' ? 'rag-dot-green' : rag === 'Amber' ? 'rag-dot-amber' : 'rag-dot-red';
  return `<span class="subtle-label ${cls}"><span class="rag-dot ${dot}" aria-hidden="true"></span>${escapeHtml(rag)}</span>`;
}

function actualBarTone(status, plannedEnd, actualEnd, todayIso) {
  if (status === 'Delayed') return 'delay';
  if (status === 'At Risk') return 'risk';
  const effectiveEnd = actualEnd || todayIso;
  if (plannedEnd && effectiveEnd > plannedEnd && status !== 'Completed') return 'delay';
  return 'ok';
}

function groupProjects(projects, groupBy) {
  if (groupBy === 'none') {
    return [{ key: '__all__', label: null, projects }];
  }
  const map = new Map();
  for (const p of projects) {
    let key = 'Unassigned';
    if (groupBy === 'sbu') key = p.sbu;
    else if (groupBy === 'technology') key = p.technology;
    else if (groupBy === 'chargingType') key = p.chargingType;
    else if (groupBy === 'clientEngagement') {
      key = p.clientEngagement?.name || 'Unassigned';
    }
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(p);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, items]) => ({ key, label: key, projects: items }));
}

function renderDualBars(item, scale, labelPrefix) {
  const pGeom = scale.computeBarGeometry(item.plannedStartDate, item.plannedEndDate);
  const hasActual = Boolean(item.actualStartDate);
  let aGeom = null;
  let actualOngoing = false;

  if (hasActual) {
    const endIso =
      item.actualEndDate ||
      (scale.todayIso >= item.actualStartDate ? scale.todayIso : item.actualStartDate);
    actualOngoing = !item.actualEndDate;
    aGeom = scale.computeBarGeometry(item.actualStartDate, endIso);
  }

  const tooltipText = [
    `${labelPrefix}: ${item.name || item.projectName}`,
    `Planned: ${item.plannedStartDate} → ${item.plannedEndDate}`,
    hasActual
      ? `Actual: ${item.actualStartDate} → ${item.actualEndDate || 'In Progress'}`
      : 'Actual: Not started',
    `Progress: ${item.progressPercent}% · Status: ${item.status}`,
  ].join('\n');

  let html = '<div class="gantt-bar-group">';
  if (pGeom) {
    const cls = [
      'bar-planned',
      hasActual ? 'top-track' : 'centered',
      pGeom.clippedLeft ? 'clipped-left' : '',
      pGeom.clippedRight ? 'clipped-right' : '',
    ]
      .filter(Boolean)
      .join(' ');
    html += `
      <div class="${cls}"
        style="left:${pGeom.left}px;width:${pGeom.width}px;"
        tabindex="0"
        data-tooltip="${escapeHtml(tooltipText)}"
        aria-label="${escapeHtml(tooltipText.replace(/\n/g, ', '))}">
        <div class="bar-progress-fill" style="width:${Math.min(100, Math.max(0, item.progressPercent))}%"></div>
        ${pGeom.clippedLeft ? '<span class="clip-arrow left" aria-hidden="true">◀</span>' : ''}
        ${pGeom.clippedRight ? '<span class="clip-arrow right" aria-hidden="true">▶</span>' : ''}
      </div>`;
  }

  if (aGeom) {
    const tone = actualBarTone(item.status, item.plannedEndDate, item.actualEndDate, scale.todayIso);
    const cls = [
      'bar-actual',
      tone,
      actualOngoing ? 'ongoing' : '',
      aGeom.clippedLeft ? 'clipped-left' : '',
      aGeom.clippedRight ? 'clipped-right' : '',
    ]
      .filter(Boolean)
      .join(' ');
    html += `
      <div class="${cls}"
        style="left:${aGeom.left}px;width:${aGeom.width}px;"
        tabindex="0"
        data-tooltip="${escapeHtml(tooltipText)}"
        aria-label="${escapeHtml(tooltipText.replace(/\n/g, ', '))}"></div>`;
  }

  html += '</div>';
  return html;
}

function renderMilestones(milestones, scale) {
  let html = '';
  for (const ms of milestones || []) {
    const x = scale.dateToX(ms.targetDate, false);
    if (x < 0 || x > scale.totalWidth) continue;
    const statusText = ms.isCompleted
      ? `Completed${ms.actualDate ? ` (${ms.actualDate})` : ''}`
      : 'Pending';
    const tip = `Milestone: ${ms.name}\nTarget: ${ms.targetDate}\nStatus: ${statusText}`;
    html += `
      <div class="milestone-diamond ${ms.isCompleted ? 'completed' : ''}"
        style="left:${x}px;"
        tabindex="0"
        data-tooltip="${escapeHtml(tip)}"
        aria-label="${escapeHtml(tip.replace(/\n/g, ', '))}"></div>`;
  }
  return html;
}

function renderGridLines(scale) {
  let html = '';
  for (const gl of scale.gridLines) {
    html += `<div class="grid-column-line ${gl.isFyBoundary ? 'fy-boundary' : ''}" style="left:${gl.x}px;"></div>`;
  }
  if (scale.todayX !== null) {
    html += `<div class="today-marker-line" style="left:${scale.todayX}px;"></div>`;
  }
  return html;
}

export function renderGantt(container, state, callbacks) {
  const {
    loading,
    projects,
    totalCount,
    role,
    filters,
    groupBy,
    zoom,
    currentFiscalYear,
    expandedProjects,
    collapsedGroups,
  } = state;

  if (loading) {
    container.innerHTML = Array.from({ length: 6 })
      .map(
        () => `
        <div class="skeleton-row">
          <div class="skeleton-bar" style="width:260px;"></div>
          <div class="skeleton-bar" style="width:90px;"></div>
          <div class="skeleton-bar" style="flex:1;"></div>
        </div>`
      )
      .join('');
    return;
  }

  // Empty Workspace State
  if (totalCount === 0) {
    const isAdmin = role === 'admin';
    container.innerHTML = `
      <div class="empty-state-box">
        <div class="empty-badge">${Icons.gantt()}</div>
        <h2>No projects tracked yet</h2>
        <p>${
          isAdmin
            ? 'Create your first project or import an Excel workbook to start tracking delivery schedules.'
            : 'No projects have been added to this workspace yet.'
        }</p>
        ${
          isAdmin
            ? `<div class="empty-actions">
                <button type="button" class="btn btn-primary btn-reg" id="empty-new-project">${Icons.add()} New Project</button>
                <button type="button" class="btn btn-outline btn-reg" id="empty-import-excel">${Icons.upload()} Import Excel</button>
              </div>`
            : ''
        }
      </div>`;
    container.querySelector('#empty-new-project')?.addEventListener('click', callbacks.onNewProject);
    container.querySelector('#empty-import-excel')?.addEventListener('click', callbacks.onImportExcel);
    return;
  }

  // No-Results Filtered State
  if (projects.length === 0) {
    container.innerHTML = `
      <div class="empty-state-box">
        <div class="empty-badge muted">${Icons.search()}</div>
        <h2>No matching projects</h2>
        <p>No projects match your current search or filter criteria.</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-outline btn-reg" id="empty-reset-filters">${Icons.reset()} Reset all filters</button>
        </div>
      </div>`;
    container.querySelector('#empty-reset-filters')?.addEventListener('click', callbacks.onResetFilters);
    return;
  }

  const scale = buildTimelineScale(filters.fiscalYear, zoom, currentFiscalYear, projects);
  const gridHtml = renderGridLines(scale);
  const groups = groupProjects(projects, groupBy);
  const isAdmin = role === 'admin';

  const tier1Html = scale.tier1
    .map(
      (c) =>
        `<div class="tier-cell tier-1-cell ${c.isFyBoundary ? 'fy-boundary' : ''}" style="width:${c.width}px;">${escapeHtml(c.label)}</div>`
    )
    .join('');

  const tier2Html = scale.tier2
    .map(
      (c) =>
        `<div class="tier-cell tier-2-cell ${c.isFyBoundary ? 'fy-boundary' : ''}" style="width:${c.width}px;">${escapeHtml(c.label)}</div>`
    )
    .join('');

  const todayPillHtml =
    scale.todayX !== null
      ? `<div class="today-pill" style="left:${scale.todayX}px;">Today</div>`
      : '';

  let rowsHtml = '';

  for (const grp of groups) {
    const isCollapsed = grp.label && collapsedGroups.has(grp.key);
    if (grp.label) {
      rowsHtml += `
        <div class="gantt-row-line gantt-group-row">
          <div class="gantt-left-pane">
            <button type="button" class="icon-btn group-toggle-btn" data-group-key="${escapeHtml(grp.key)}" aria-expanded="${!isCollapsed}" aria-label="Toggle group ${escapeHtml(grp.label)}">
              ${isCollapsed ? Icons.chevronRight() : Icons.chevronDown()}
            </button>
            <span>${escapeHtml(grp.label)}</span>
            <span class="group-count-tag">${grp.projects.length} project${grp.projects.length === 1 ? '' : 's'}</span>
          </div>
          <div class="gantt-canvas-row" style="width:${scale.totalWidth}px;">${gridHtml}</div>
        </div>`;
    }

    if (isCollapsed) continue;

    for (const p of grp.projects) {
      const isExpanded = expandedProjects.has(p.id);
      const engName = p.clientEngagement?.name || '';
      const subMeta = `${p.projectCode} · ${engName} · ${p.technology}`;

      rowsHtml += `
        <div class="gantt-row-line gantt-project-row" data-project-id="${escapeHtml(p.id)}">
          <div class="gantt-left-pane">
            <div class="col-name">
              <button type="button" class="icon-btn proj-toggle-btn" data-project-id="${escapeHtml(p.id)}" aria-expanded="${isExpanded}" aria-controls="phases-${escapeHtml(p.id)}" aria-label="${isExpanded ? 'Collapse' : 'Expand'} ${escapeHtml(p.projectName)}">
                ${isExpanded ? Icons.chevronDown() : Icons.chevronRight()}
              </button>
              <div class="project-name-stack">
                <button type="button" class="project-title-btn" data-open-project="${escapeHtml(p.id)}" title="${escapeHtml(p.projectName)}">${escapeHtml(p.projectName)}</button>
                <span class="project-submeta" title="${escapeHtml(subMeta)}">${escapeHtml(subMeta)}</span>
              </div>
            </div>
            <div class="col-status"><span class="subtle-label ${statusBadgeClass(p.status)}">${escapeHtml(p.status)}</span></div>
            <div class="col-rag">${ragBadgeHtml(p.ragHealth)}</div>
            <div class="col-pct">${p.progressPercent}%</div>
            ${
              isAdmin
                ? `<div class="row-quick-actions">
                    <button type="button" class="icon-btn" data-edit-project="${escapeHtml(p.id)}" title="Edit Project" aria-label="Edit ${escapeHtml(p.projectName)}">${Icons.edit()}</button>
                    <button type="button" class="icon-btn danger" data-delete-project="${escapeHtml(p.id)}" title="Delete Project" aria-label="Delete ${escapeHtml(p.projectName)}">${Icons.delete()}</button>
                  </div>`
                : ''
            }
          </div>
          <div class="gantt-canvas-row" style="width:${scale.totalWidth}px;">
            ${gridHtml}
            ${renderDualBars(p, scale, p.projectCode)}
            ${renderMilestones(p.milestones, scale)}
          </div>
        </div>`;

      if (isExpanded && Array.isArray(p.phases)) {
        rowsHtml += `<div class="gantt-phases-group" id="phases-${escapeHtml(p.id)}">`;
        for (const ph of p.phases) {
          rowsHtml += `
            <div class="gantt-row-line gantt-phase-row">
              <div class="gantt-left-pane">
                <div class="col-name">
                  <div class="phase-indent" title="${escapeHtml(ph.name)}">${escapeHtml(ph.name)}</div>
                </div>
                <div class="col-status"><span class="subtle-label ${statusBadgeClass(ph.status)}">${escapeHtml(ph.status)}</span></div>
                <div class="col-rag"></div>
                <div class="col-pct">${ph.progressPercent}%</div>
              </div>
              <div class="gantt-canvas-row" style="width:${scale.totalWidth}px;">
                ${gridHtml}
                ${renderDualBars(ph, scale, 'Phase')}
              </div>
            </div>`;
        }
        rowsHtml += '</div>';
      }
    }
  }

  container.innerHTML = `
    <div class="gantt-table">
      <div class="gantt-row-line gantt-header-line">
        <div class="gantt-left-pane">
          <div class="col-name">Project / Lifecycle Phase</div>
          <div class="col-status">Status</div>
          <div class="col-rag">RAG</div>
          <div class="col-pct">%</div>
        </div>
        <div class="gantt-timeline-pane" style="width:${scale.totalWidth}px;">
          <div class="timeline-tier timeline-tier-1">${tier1Html}</div>
          <div class="timeline-tier timeline-tier-2">${tier2Html}</div>
          ${todayPillHtml}
        </div>
      </div>
      ${rowsHtml}
    </div>`;

  // Wire row interactions
  container.querySelectorAll('.group-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onToggleGroup(btn.dataset.groupKey));
  });
  container.querySelectorAll('.proj-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onToggleProject(btn.dataset.projectId));
  });
  container.querySelectorAll('[data-open-project]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onOpenProject(btn.dataset.openProject));
  });
  container.querySelectorAll('[data-edit-project]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onOpenProject(btn.dataset.editProject));
  });
  container.querySelectorAll('[data-delete-project]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onDeleteProject(btn.dataset.deleteProject));
  });

  // Wire tooltips on bars & milestone diamonds
  const tooltipEl = document.getElementById('gantt-tooltip');
  const showTip = (el, e) => {
    const txt = el.dataset.tooltip;
    if (!txt) return;
    tooltipEl.textContent = txt;
    tooltipEl.style.whiteSpace = 'pre-line';
    tooltipEl.classList.remove('hidden');
    const rect = el.getBoundingClientRect();
    const x = e && e.clientX ? e.clientX + 12 : rect.left;
    const y = e && e.clientY ? e.clientY - 12 : rect.top - 12;
    tooltipEl.style.left = `${Math.min(x, window.innerWidth - 290)}px`;
    tooltipEl.style.top = `${Math.max(8, y - tooltipEl.offsetHeight)}px`;
  };
  const hideTip = () => tooltipEl.classList.add('hidden');

  container.querySelectorAll('[data-tooltip]').forEach((el) => {
    el.addEventListener('mouseenter', (e) => showTip(el, e));
    el.addEventListener('mousemove', (e) => showTip(el, e));
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', () => showTip(el, null));
    el.addEventListener('blur', hideTip);
  });
}
