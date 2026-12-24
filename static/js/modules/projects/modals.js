import { renderBannerAlert } from '../../shared/alerts.js';
import { projectsApi as api } from './api.js';
import {
  bindDateRangeControls,
  closeActiveDateRangePopover,
  formatDateRangeDisplay,
  renderOutlinedDateRange,
} from '../../shared/dateRange.js';
import { escapeHtml, ragBadgeHtml, statusBadgeClass } from '../../shared/ui.js';
import { Icons } from '../../shared/icons.js';

const modalRoot = () => document.getElementById('modal-root');
const confirmRoot = () => document.getElementById('confirm-root');

const PHASE_PCT_ERROR_MSG = 'Enter a whole number from 0 to 100.';

function isValidWholePercent(rawVal) {
  const s = String(rawVal ?? '').trim();
  if (!/^\d+$/.test(s)) return false;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= 100;
}

function splitPhasesEvenly(phaseNames, startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  const msDay = 86_400_000;
  const totalDays = Math.max(Math.floor((end - start) / msDay) + 1, 1);
  const count = phaseNames.length;

  return phaseNames.map((name, idx) => {
    const sOff = Math.floor((idx * totalDays) / count);
    let eOff = Math.floor(((idx + 1) * totalDays) / count) - 1;
    if (eOff < sOff) eOff = sOff;
    if (idx === count - 1) eOff = totalDays - 1;
    const pStart = new Date(Math.min(start + sOff * msDay, end)).toISOString().slice(0, 10);
    const pEnd = new Date(Math.min(start + eOff * msDay, end)).toISOString().slice(0, 10);
    return {
      name,
      sortOrder: idx,
      plannedStartDate: pStart,
      plannedEndDate: pEnd < pStart ? pStart : pEnd,
      actualStartDate: '',
      actualEndDate: '',
      progressPercent: '0',
      status: 'Not Started',
    };
  });
}

export function openDeleteConfirmDialog(project, onConfirmed) {
  const root = confirmRoot();
  const phaseCount = project.phases?.length || 0;
  const msCount = project.milestones?.length || 0;

  root.innerHTML = `
    <div class="modal-backdrop confirm-backdrop" id="delete-confirm-backdrop">
      <div class="modal-panel confirm-sm" role="dialog" aria-modal="true" aria-labelledby="del-title">
        <div class="modal-header">
          <h2 id="del-title">Delete Project ${escapeHtml(project.projectCode)}?</h2>
          <button type="button" class="icon-btn" id="del-close" aria-label="Close dialog">${Icons.dismiss()}</button>
        </div>
        <div class="modal-body">
          <div style="display:flex;gap:12px;align-items:flex-start;">
            <span style="color:var(--color-error);flex-shrink:0;">${Icons.error()}</span>
            <p style="margin:0;line-height:1.5;">
              Are you sure you want to permanently delete <strong>${escapeHtml(project.projectName)}</strong>?
              All <strong>${phaseCount}</strong> lifecycle phases and <strong>${msCount}</strong> milestones associated with this project will also be permanently removed. This action cannot be undone.
            </p>
          </div>
        </div>
        <div class="modal-footer">
          <div class="modal-footer-right">
            <button type="button" class="btn btn-outline btn-reg" id="del-cancel">Cancel</button>
            <button type="button" class="btn btn-danger-primary btn-reg" id="del-confirm">Delete Permanently</button>
          </div>
        </div>
      </div>
    </div>`;

  const close = () => {
    root.innerHTML = '';
  };
  root.querySelector('#del-close').addEventListener('click', close);
  root.querySelector('#del-cancel').addEventListener('click', close);
  root.querySelector('#del-cancel').focus();
  root.querySelector('#delete-confirm-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'delete-confirm-backdrop') close();
  });
  root.querySelector('#del-confirm').addEventListener('click', async () => {
    const btn = root.querySelector('#del-confirm');
    btn.disabled = true;
    btn.textContent = 'Deleting...';
    try {
      await onConfirmed();
      close();
    } catch {
      btn.disabled = false;
      btn.textContent = 'Delete Permanently';
    }
  });
}

function openTechSwitchDialog(oldTech, newTech, onDecision) {
  const root = confirmRoot();
  const targetTemplate = newTech === 'AI' ? 'AI Lifecycle' : 'Standard SDLC';

  root.innerHTML = `
    <div class="modal-backdrop confirm-backdrop" id="tech-confirm-backdrop">
      <div class="modal-panel confirm-md" role="dialog" aria-modal="true" aria-labelledby="tech-title">
        <div class="modal-header">
          <h2 id="tech-title">Replace Lifecycle Phases?</h2>
          <button type="button" class="icon-btn" id="tech-close" aria-label="Close dialog">${Icons.dismiss()}</button>
        </div>
        <div class="modal-body">
          <div style="display:flex;gap:12px;align-items:flex-start;">
            <span style="color:var(--color-warning-dark);flex-shrink:0;">${Icons.warning()}</span>
            <p style="margin:0;line-height:1.5;">
              Changing Technology from <strong>${escapeHtml(oldTech)}</strong> to <strong>${escapeHtml(newTech)}</strong> switches the default lifecycle template to <strong>${targetTemplate}</strong>.
              Existing phases already contain dates or progress. Would you like to replace them or keep your current phases?
            </p>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-label btn-reg" id="tech-cancel">Cancel</button>
          <div class="modal-footer-right">
            <button type="button" class="btn btn-outline btn-reg" id="tech-keep">Keep Current Phases</button>
            <button type="button" class="btn btn-primary btn-reg" id="tech-replace">Replace Phases</button>
          </div>
        </div>
      </div>
    </div>`;

  const close = (choice) => {
    root.innerHTML = '';
    onDecision(choice);
  };
  root.querySelector('#tech-close').addEventListener('click', () => close('cancel'));
  root.querySelector('#tech-cancel').addEventListener('click', () => close('cancel'));
  root.querySelector('#tech-keep').addEventListener('click', () => close('keep'));
  root.querySelector('#tech-replace').addEventListener('click', () => close('replace'));
  root.querySelector('#tech-cancel').focus();
}

export function openProjectDrawer({ project, mode, meta, engagements, onSaved, onDeleted, onToast }) {
  const root = modalRoot();
  const isReadOnly = mode === 'readonly';
  const isEdit = mode === 'edit';

  if (isReadOnly && project) {
    renderReadOnlyDrawer(root, project);
    return;
  }

  const defaultStart = `${new Date().getFullYear()}-10-01`;
  const defaultEnd = `${new Date().getFullYear() + 1}-03-31`;

  const formState = project
    ? {
        id: project.id,
        projectCode: project.projectCode,
        projectName: project.projectName,
        technology: project.technology,
        sbu: project.sbu,
        clientEngagementId: project.clientEngagementId || '',
        clientEngagementName: project.clientEngagement?.name || '',
        chargingType: project.chargingType,
        projectOwner: project.projectOwner,
        status: project.status,
        ragHealth: project.ragHealth,
        plannedStartDate: project.plannedStartDate,
        plannedEndDate: project.plannedEndDate,
        actualStartDate: project.actualStartDate || '',
        actualEndDate: project.actualEndDate || '',
        remarks: project.remarks || '',
        phases: (project.phases || []).map((ph, idx) => ({
          name: ph.name,
          sortOrder: idx,
          plannedStartDate: ph.plannedStartDate,
          plannedEndDate: ph.plannedEndDate,
          actualStartDate: ph.actualStartDate || '',
          actualEndDate: ph.actualEndDate || '',
          progressPercent: String(ph.progressPercent ?? 0),
          status: ph.status,
        })),
        milestones: (project.milestones || []).map((ms) => ({
          name: ms.name,
          targetDate: ms.targetDate,
          actualDate: ms.actualDate || '',
          isCompleted: Boolean(ms.isCompleted),
        })),
      }
    : {
        id: null,
        projectCode: '',
        projectName: '',
        technology: 'Web',
        sbu: meta.sbus[0],
        clientEngagementId: '',
        clientEngagementName: '',
        chargingType: meta.chargingTypes[0],
        projectOwner: '',
        status: 'Not Started',
        ragHealth: 'Green',
        plannedStartDate: defaultStart,
        plannedEndDate: defaultEnd,
        actualStartDate: '',
        actualEndDate: '',
        remarks: '',
        phases: splitPhasesEvenly(meta.standardSdlcPhases, defaultStart, defaultEnd),
        milestones: [],
      };

  let lastTech = formState.technology;
  let fieldErrors = {};
  let topError = '';

  const close = () => {
    closeActiveDateRangePopover();
    root.innerHTML = '';
  };

  const hasAutoExpand = () => {
    if (!formState.plannedStartDate || !formState.plannedEndDate) return false;
    return formState.phases.some(
      (ph) =>
        (ph.plannedStartDate && ph.plannedStartDate < formState.plannedStartDate) ||
        (ph.plannedEndDate && ph.plannedEndDate > formState.plannedEndDate)
    );
  };

  const render = ({ scrollToFirstError = false } = {}) => {
    closeActiveDateRangePopover();
    const prevForm = root.querySelector('#project-form');
    const savedScrollTop = prevForm ? prevForm.scrollTop : 0;

    const templateLabel = formState.technology === 'AI' ? 'AI Lifecycle' : 'Standard SDLC';

    const optHtml = (list, sel) =>
      list
        .map(
          (v) =>
            `<option value="${escapeHtml(v)}" ${v === sel ? 'selected' : ''}>${escapeHtml(v)}</option>`
        )
        .join('');

    const phasesHtml = formState.phases
      .map((ph, idx) => {
        const phNameErr = fieldErrors[`phase_${idx}_name`] || '';
        const phPctErr = fieldErrors[`phase_${idx}_pct`] || '';
        const phPlanErr = fieldErrors[`phase_${idx}_plan`] || '';
        const phActErr = fieldErrors[`phase_${idx}_act`] || '';

        return `
        <div class="phase-card" data-phase-idx="${idx}">
          <span class="phase-order-pill">#${idx + 1}</span>
          <div class="phase-fields-row">
            <div class="outlined-field ${ph.name ? 'has-value' : ''} ${phNameErr ? 'has-error' : ''}" style="flex:1;min-width:140px;">
              <div class="outlined-box">
                <label class="outlined-label" for="ph-name-${idx}">Phase Name <span class="req-star">*</span></label>
                <input id="ph-name-${idx}" type="text" class="outlined-input ph-name" value="${escapeHtml(ph.name)}" aria-invalid="${phNameErr ? 'true' : 'false'}" aria-describedby="ph-name-${idx}-help" />
              </div>
              <div id="ph-name-${idx}-help" class="outlined-helper ${phNameErr ? 'is-error' : ''}" ${phNameErr ? 'role="alert"' : ''}>${escapeHtml(phNameErr)}</div>
            </div>
            <div class="outlined-field has-value" style="width:144px;">
              <div class="outlined-box">
                <label class="outlined-label" for="ph-status-${idx}">Status <span class="req-star">*</span></label>
                <select id="ph-status-${idx}" class="outlined-select ph-status">${optHtml(meta.statuses, ph.status)}</select>
              </div>
              <div class="outlined-helper"></div>
            </div>
            <div class="outlined-field ${String(ph.progressPercent).length ? 'has-value' : ''} ${phPctErr ? 'has-error' : ''}" style="width:104px;">
              <div class="outlined-box">
                <label class="outlined-label" for="ph-pct-${idx}">% Progress</label>
                <input id="ph-pct-${idx}" type="text" inputmode="numeric" class="outlined-input ph-pct" value="${escapeHtml(ph.progressPercent)}" aria-invalid="${phPctErr ? 'true' : 'false'}" aria-describedby="ph-pct-${idx}-help" />
                <span class="outlined-suffix" aria-hidden="true">%</span>
              </div>
              <div id="ph-pct-${idx}-help" class="outlined-helper ${phPctErr ? 'is-error' : ''}" ${phPctErr ? 'role="alert"' : ''}>${escapeHtml(phPctErr)}</div>
            </div>
          </div>
          <div class="phase-actions-col">
            <button type="button" class="icon-btn ph-up" ${idx === 0 ? 'disabled' : ''} title="Move up" aria-label="Move phase up">${Icons.chevronUp()}</button>
            <button type="button" class="icon-btn ph-down" ${idx === formState.phases.length - 1 ? 'disabled' : ''} title="Move down" aria-label="Move phase down">${Icons.chevronDown()}</button>
            <button type="button" class="icon-btn danger ph-remove" title="Remove phase" aria-label="Remove phase">${Icons.delete()}</button>
          </div>
          <div class="phase-dates-row ${isEdit ? 'is-edit' : 'is-create'}">
            ${renderOutlinedDateRange({
              id: `ph-planned-${idx}`,
              label: 'Planned Date Range',
              required: true,
              startDate: ph.plannedStartDate,
              endDate: ph.plannedEndDate,
              error: phPlanErr,
              supportingText: 'MM/DD/YYYY – MM/DD/YYYY',
            })}
            ${
              isEdit
                ? renderOutlinedDateRange({
                    id: `ph-actual-${idx}`,
                    label: 'Actual Date Range',
                    required: false,
                    startDate: ph.actualStartDate,
                    endDate: ph.actualEndDate,
                    error: phActErr,
                    supportingText: 'Leave end blank for Ongoing',
                  })
                : ''
            }
          </div>
        </div>`;
      })
      .join('');

    const milestonesHtml = formState.milestones
      .map(
        (ms, idx) => `
        <div class="milestone-card" data-ms-idx="${idx}">
          <div class="outlined-field ${ms.name ? 'has-value' : ''}">
            <div class="outlined-box">
              <label class="outlined-label" for="ms-name-${idx}">Milestone Name <span class="req-star">*</span></label>
              <input id="ms-name-${idx}" type="text" class="outlined-input ms-name" value="${escapeHtml(ms.name)}" />
            </div>
          </div>
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="ms-target-${idx}">Target Date <span class="req-star">*</span></label>
              <input id="ms-target-${idx}" type="date" class="outlined-input ms-target" value="${escapeHtml(ms.targetDate)}" />
            </div>
          </div>
          <div class="outlined-field has-value">
            <div class="outlined-box">
              <label class="outlined-label" for="ms-actual-${idx}">Actual Date</label>
              <input id="ms-actual-${idx}" type="date" class="outlined-input ms-actual" value="${escapeHtml(ms.actualDate)}" />
            </div>
          </div>
          <label class="ds-checkbox-label">
            <span class="ds-checkbox-halo"><input type="checkbox" class="ms-done" ${ms.isCompleted ? 'checked' : ''} /></span>
            <span>Done</span>
          </label>
          <button type="button" class="icon-btn danger ms-remove" style="margin-top:8px;" aria-label="Remove milestone">${Icons.delete()}</button>
        </div>`
      )
      .join('');

    root.innerHTML = `
      <div class="modal-backdrop drawer-backdrop" id="project-drawer-backdrop">
        <div class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
          <div class="modal-header">
            <h2 id="drawer-title">${isEdit ? `Edit Project — ${escapeHtml(formState.projectCode)}` : 'New Project'}</h2>
            <button type="button" class="icon-btn" id="drawer-close" aria-label="Close drawer">${Icons.dismiss()}</button>
          </div>
          <form class="modal-body" id="project-form" novalidate>
            ${topError ? renderBannerAlert({ variant: 'error', message: topError }) : ''}

            <div>
              <h3 class="section-heading" style="margin-bottom:16px;">Project Details</h3>
              <div class="form-grid-2">
                <div class="outlined-field ${formState.projectCode ? 'has-value' : ''} ${fieldErrors.projectCode ? 'has-error' : ''}">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-code">Project Code <span class="req-star">*</span></label>
                    <input id="f-code" type="text" class="outlined-input" value="${escapeHtml(formState.projectCode)}" aria-invalid="${fieldErrors.projectCode ? 'true' : 'false'}" aria-describedby="f-code-help" />
                  </div>
                  <div id="f-code-help" class="outlined-helper ${fieldErrors.projectCode ? 'is-error' : ''}" ${fieldErrors.projectCode ? 'role="alert"' : ''}>${escapeHtml(fieldErrors.projectCode || '')}</div>
                </div>

                <div class="outlined-field ${formState.projectName ? 'has-value' : ''} ${fieldErrors.projectName ? 'has-error' : ''}">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-name">Project Name <span class="req-star">*</span></label>
                    <input id="f-name" type="text" class="outlined-input" value="${escapeHtml(formState.projectName)}" aria-invalid="${fieldErrors.projectName ? 'true' : 'false'}" aria-describedby="f-name-help" />
                  </div>
                  <div id="f-name-help" class="outlined-helper ${fieldErrors.projectName ? 'is-error' : ''}" ${fieldErrors.projectName ? 'role="alert"' : ''}>${escapeHtml(fieldErrors.projectName || '')}</div>
                </div>

                <div class="outlined-field has-value">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-tech">Technology <span class="req-star">*</span></label>
                    <select id="f-tech" class="outlined-select">${optHtml(meta.technologies, formState.technology)}</select>
                  </div>
                  <div class="outlined-helper"></div>
                </div>

                <div class="outlined-field has-value">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-sbu">SBU <span class="req-star">*</span></label>
                    <select id="f-sbu" class="outlined-select">${optHtml(meta.sbus, formState.sbu)}</select>
                  </div>
                  <div class="outlined-helper"></div>
                </div>

                <div class="outlined-field ${formState.clientEngagementName ? 'has-value' : ''} ${fieldErrors.clientEngagement ? 'has-error' : ''}">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-eng">Client Engagement <span class="req-star">*</span></label>
                    <input id="f-eng" type="text" class="outlined-input" value="${escapeHtml(formState.clientEngagementName)}" autocomplete="off" aria-invalid="${fieldErrors.clientEngagement ? 'true' : 'false'}" aria-describedby="f-eng-help" />
                  </div>
                  <div id="eng-combobox-list" class="combobox-list hidden" role="listbox"></div>
                  <div id="f-eng-help" class="outlined-helper ${fieldErrors.clientEngagement ? 'is-error' : ''}" ${fieldErrors.clientEngagement ? 'role="alert"' : ''}>${escapeHtml(fieldErrors.clientEngagement || '')}</div>
                </div>

                <div class="outlined-field has-value">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-charging">Charging Type <span class="req-star">*</span></label>
                    <select id="f-charging" class="outlined-select">${optHtml(meta.chargingTypes, formState.chargingType)}</select>
                  </div>
                  <div class="outlined-helper"></div>
                </div>

                <div class="outlined-field ${formState.projectOwner ? 'has-value' : ''} ${fieldErrors.projectOwner ? 'has-error' : ''}">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-owner">Project Owner / PM <span class="req-star">*</span></label>
                    <input id="f-owner" type="text" class="outlined-input" value="${escapeHtml(formState.projectOwner)}" aria-invalid="${fieldErrors.projectOwner ? 'true' : 'false'}" aria-describedby="f-owner-help" />
                  </div>
                  <div id="f-owner-help" class="outlined-helper ${fieldErrors.projectOwner ? 'is-error' : ''}" ${fieldErrors.projectOwner ? 'role="alert"' : ''}>${escapeHtml(fieldErrors.projectOwner || '')}</div>
                </div>

                <div class="outlined-field has-value">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-status">Status <span class="req-star">*</span></label>
                    <select id="f-status" class="outlined-select">${optHtml(meta.statuses, formState.status)}</select>
                  </div>
                  <div class="outlined-helper"></div>
                </div>

                <div class="outlined-field has-value">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-rag">RAG Health <span class="req-star">*</span></label>
                    <select id="f-rag" class="outlined-select">${optHtml(meta.ragHealths, formState.ragHealth)}</select>
                  </div>
                  <div class="outlined-helper"></div>
                </div>

                ${
                  isEdit
                    ? '<div></div>'
                    : renderOutlinedDateRange({
                        id: 'proj-planned-range',
                        label: 'Planned Date Range',
                        required: true,
                        startDate: formState.plannedStartDate,
                        endDate: formState.plannedEndDate,
                        error: fieldErrors.plannedRange || '',
                        supportingText: 'MM/DD/YYYY – MM/DD/YYYY',
                      })
                }

                ${
                  isEdit
                    ? `${renderOutlinedDateRange({
                        id: 'proj-planned-range',
                        label: 'Planned Date Range',
                        required: true,
                        startDate: formState.plannedStartDate,
                        endDate: formState.plannedEndDate,
                        error: fieldErrors.plannedRange || '',
                        supportingText: 'MM/DD/YYYY – MM/DD/YYYY',
                      })}
                      ${renderOutlinedDateRange({
                        id: 'proj-actual-range',
                        label: 'Actual Date Range',
                        required: false,
                        startDate: formState.actualStartDate,
                        endDate: formState.actualEndDate,
                        error: fieldErrors.actualRange || '',
                        supportingText: 'Leave end blank for Ongoing',
                      })}`
                    : ''
                }

                <div class="outlined-field is-textarea form-span-2 ${formState.remarks ? 'has-value' : ''}">
                  <div class="outlined-box">
                    <label class="outlined-label" for="f-remarks">Remarks / Notes</label>
                    <textarea id="f-remarks" rows="2" class="outlined-textarea">${escapeHtml(formState.remarks)}</textarea>
                  </div>
                </div>
              </div>
            </div>

            ${
              hasAutoExpand()
                ? renderBannerAlert({
                    variant: 'info',
                    message:
                      'Parent project planned dates will automatically expand to encompass all lifecycle phase dates when saved.',
                  })
                : ''
            }

            <div>
              <div class="section-heading-row">
                <h3 class="section-heading">Lifecycle Phases <span class="subtle-label badge-info">${templateLabel}</span></h3>
                <button type="button" class="btn btn-outline btn-sm" id="btn-add-phase">${Icons.add()} Add Custom Phase</button>
              </div>
              <div class="editor-list">${phasesHtml || '<p style="color:var(--color-text-muted);margin:0;">No phases added.</p>'}</div>
            </div>

            <div>
              <div class="section-heading-row">
                <h3 class="section-heading">Milestones</h3>
                <button type="button" class="btn btn-outline btn-sm" id="btn-add-milestone">${Icons.add()} Add Milestone</button>
              </div>
              <div class="editor-list">${milestonesHtml || '<p style="color:var(--color-text-muted);margin:0;">No milestones added.</p>'}</div>
            </div>
          </form>
          <div class="modal-footer">
            ${
              isEdit
                ? `<button type="button" class="btn btn-danger-outline btn-reg" id="btn-delete-project">${Icons.delete()} Delete Project</button>`
                : '<span></span>'
            }
            <div class="modal-footer-right">
              <button type="button" class="btn btn-outline btn-reg" id="drawer-cancel">Cancel</button>
              <button type="button" class="btn btn-primary btn-reg" id="drawer-save">${isEdit ? 'Save Changes' : 'Create Project'}</button>
            </div>
          </div>
        </div>
      </div>`;

    bindEvents();

    // Restore scroll position unless failed submit explicitly requested scrolling to first error
    const nextForm = root.querySelector('#project-form');
    if (nextForm) {
      if (scrollToFirstError) {
        const firstErr = nextForm.querySelector('.has-error, .ds-alert-error');
        if (firstErr) {
          firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstErr.querySelector('input, select, [tabindex="0"]')?.focus();
        }
      } else if (savedScrollTop > 0) {
        nextForm.scrollTop = savedScrollTop;
        requestAnimationFrame(() => {
          nextForm.scrollTop = savedScrollTop;
        });
      }
    }
  };

  const syncDomToState = () => {
    const q = (id) => root.querySelector(id);
    if (!q('#f-code')) return;
    formState.projectCode = q('#f-code').value;
    formState.projectName = q('#f-name').value;
    formState.technology = q('#f-tech').value;
    formState.sbu = q('#f-sbu').value;
    formState.clientEngagementName = q('#f-eng').value;
    formState.chargingType = q('#f-charging').value;
    formState.projectOwner = q('#f-owner').value;
    formState.status = q('#f-status').value;
    formState.ragHealth = q('#f-rag').value;
    formState.remarks = q('#f-remarks').value;

    const matched = engagements.find(
      (e) => e.name.toLowerCase() === formState.clientEngagementName.trim().toLowerCase()
    );
    formState.clientEngagementId = matched ? matched.id : '';

    root.querySelectorAll('.phase-card').forEach((card, idx) => {
      const ph = formState.phases[idx];
      if (!ph) return;
      ph.name = card.querySelector('.ph-name').value;
      ph.status = card.querySelector('.ph-status').value;
      ph.progressPercent = card.querySelector('.ph-pct').value;
    });

    root.querySelectorAll('.milestone-card').forEach((card, idx) => {
      const ms = formState.milestones[idx];
      if (!ms) return;
      ms.name = card.querySelector('.ms-name').value;
      ms.targetDate = card.querySelector('.ms-target').value;
      ms.actualDate = card.querySelector('.ms-actual').value;
      ms.isCompleted = card.querySelector('.ms-done').checked;
    });
  };

  const bindEvents = () => {
    root.querySelector('#drawer-close').addEventListener('click', close);
    root.querySelector('#drawer-cancel').addEventListener('click', close);
    root.querySelector('#project-drawer-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'project-drawer-backdrop') close();
    });

    // Keep floating label notched state in sync on typing
    root.querySelectorAll('.outlined-input, .outlined-textarea').forEach((inp) => {
      inp.addEventListener('input', () => {
        const wrapper = inp.closest('.outlined-field');
        if (wrapper) wrapper.classList.toggle('has-value', Boolean(inp.value));
      });
    });

    // Phase % Progress: block non-integer keystrokes & apply live #B00020 error state on invalid paste/value
    const BLOCKED_PCT_KEYS = new Set(['.', ',', '-', '+', 'e', 'E']);
    root.querySelectorAll('.ph-pct').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (BLOCKED_PCT_KEYS.has(e.key)) {
          e.preventDefault();
        }
      });

      inp.addEventListener('input', () => {
        const card = inp.closest('.phase-card');
        if (!card) return;
        const idx = Number(card.dataset.phaseIdx);
        const ph = formState.phases[idx];
        if (!ph) return;
        ph.progressPercent = inp.value;

        const wrapper = inp.closest('.outlined-field');
        const helper = wrapper?.querySelector('.outlined-helper');
        const valid = isValidWholePercent(inp.value);
        if (!valid) {
          fieldErrors[`phase_${idx}_pct`] = PHASE_PCT_ERROR_MSG;
          wrapper?.classList.add('has-error');
          inp.setAttribute('aria-invalid', 'true');
          if (helper) {
            helper.textContent = PHASE_PCT_ERROR_MSG;
            helper.classList.add('is-error');
            helper.setAttribute('role', 'alert');
          }
        } else {
          delete fieldErrors[`phase_${idx}_pct`];
          wrapper?.classList.remove('has-error');
          inp.setAttribute('aria-invalid', 'false');
          if (helper) {
            helper.textContent = '';
            helper.classList.remove('is-error');
            helper.removeAttribute('role');
          }
        }
      });
    });

    // Bind Date Range calendar popovers for Project & Phases
    const getRangeById = (drId) => {
      if (drId === 'proj-planned-range') {
        return { startDate: formState.plannedStartDate, endDate: formState.plannedEndDate };
      }
      if (drId === 'proj-actual-range') {
        return { startDate: formState.actualStartDate, endDate: formState.actualEndDate };
      }
      const mPlan = /^ph-planned-(\d+)$/.exec(drId);
      if (mPlan) {
        const ph = formState.phases[Number(mPlan[1])];
        return ph ? { startDate: ph.plannedStartDate, endDate: ph.plannedEndDate } : null;
      }
      const mAct = /^ph-actual-(\d+)$/.exec(drId);
      if (mAct) {
        const ph = formState.phases[Number(mAct[1])];
        return ph ? { startDate: ph.actualStartDate, endDate: ph.actualEndDate } : null;
      }
      return null;
    };

    const applyRangeById = (drId, { startDate, endDate }) => {
      syncDomToState();
      if (drId === 'proj-planned-range') {
        formState.plannedStartDate = startDate;
        formState.plannedEndDate = endDate;
        delete fieldErrors.plannedRange;
      } else if (drId === 'proj-actual-range') {
        formState.actualStartDate = startDate;
        formState.actualEndDate = endDate;
        delete fieldErrors.actualRange;
      } else {
        const mPlan = /^ph-planned-(\d+)$/.exec(drId);
        const mAct = /^ph-actual-(\d+)$/.exec(drId);
        if (mPlan) {
          const idx = Number(mPlan[1]);
          formState.phases[idx].plannedStartDate = startDate;
          formState.phases[idx].plannedEndDate = endDate;
          delete fieldErrors[`phase_${idx}_plan`];
        } else if (mAct) {
          const idx = Number(mAct[1]);
          formState.phases[idx].actualStartDate = startDate;
          formState.phases[idx].actualEndDate = endDate;
          delete fieldErrors[`phase_${idx}_act`];
        }
      }
      render();
    };

    bindDateRangeControls(root, getRangeById, applyRangeById);

    // Inline Client Engagement combobox
    const engInput = root.querySelector('#f-eng');
    const comboList = root.querySelector('#eng-combobox-list');
    const renderCombo = () => {
      const val = engInput.value.trim();
      const valL = val.toLowerCase();
      const matches = engagements.filter((e) => e.name.toLowerCase().includes(valL));
      const exact = engagements.some((e) => e.name.toLowerCase() === valL);

      let html = matches
        .map(
          (e) =>
            `<button type="button" class="combobox-option" data-eng-name="${escapeHtml(e.name)}">${escapeHtml(e.name)}</button>`
        )
        .join('');
      if (val && !exact) {
        html += `<button type="button" class="combobox-option create-opt" data-eng-name="${escapeHtml(val)}">${Icons.add()} Create "${escapeHtml(val)}"</button>`;
      }
      if (!html) {
        comboList.classList.add('hidden');
        return;
      }
      comboList.innerHTML = html;
      comboList.classList.remove('hidden');
      comboList.querySelectorAll('.combobox-option').forEach((opt) => {
        opt.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          engInput.value = opt.dataset.engName;
          engInput.closest('.outlined-field')?.classList.add('has-value');
          comboList.classList.add('hidden');
        });
      });
    };
    engInput.addEventListener('focus', renderCombo);
    engInput.addEventListener('input', renderCombo);
    engInput.addEventListener('blur', () => setTimeout(() => comboList.classList.add('hidden'), 150));

    // Technology switch confirmation (AC-9)
    root.querySelector('#f-tech').addEventListener('change', (e) => {
      syncDomToState();
      const newTech = e.target.value;
      const crossingTemplate = (lastTech === 'AI') !== (newTech === 'AI');
      if (!crossingTemplate) {
        lastTech = newTech;
        return;
      }
      const hasPopulatedPhases =
        isEdit &&
        formState.phases.some(
          (ph) => Number(ph.progressPercent) > 0 || ph.actualStartDate || ph.plannedStartDate
        );

      const applyTemplate = () => {
        const names = newTech === 'AI' ? meta.aiLifecyclePhases : meta.standardSdlcPhases;
        const pS = formState.plannedStartDate || defaultStart;
        const pE = formState.plannedEndDate >= pS ? formState.plannedEndDate : pS;
        formState.phases = splitPhasesEvenly(names, pS, pE);
      };

      if (hasPopulatedPhases) {
        openTechSwitchDialog(lastTech, newTech, (choice) => {
          if (choice === 'cancel') {
            formState.technology = lastTech;
            render();
          } else if (choice === 'replace') {
            lastTech = newTech;
            applyTemplate();
            render();
          } else {
            lastTech = newTech;
            render();
          }
        });
      } else {
        lastTech = newTech;
        applyTemplate();
        render();
      }
    });

    // Phase controls (preserve scroll!)
    root.querySelector('#btn-add-phase').addEventListener('click', () => {
      syncDomToState();
      formState.phases.push({
        name: 'Custom Phase',
        sortOrder: formState.phases.length,
        plannedStartDate: formState.plannedStartDate || defaultStart,
        plannedEndDate: formState.plannedEndDate || defaultEnd,
        actualStartDate: '',
        actualEndDate: '',
        progressPercent: '0',
        status: 'Not Started',
      });
      render();
    });

    root.querySelectorAll('.phase-card').forEach((card) => {
      const idx = Number(card.dataset.phaseIdx);
      card.querySelector('.ph-up').addEventListener('click', () => {
        syncDomToState();
        if (idx > 0) {
          [formState.phases[idx - 1], formState.phases[idx]] = [
            formState.phases[idx],
            formState.phases[idx - 1],
          ];
          render();
        }
      });
      card.querySelector('.ph-down').addEventListener('click', () => {
        syncDomToState();
        if (idx < formState.phases.length - 1) {
          [formState.phases[idx + 1], formState.phases[idx]] = [
            formState.phases[idx],
            formState.phases[idx + 1],
          ];
          render();
        }
      });
      card.querySelector('.ph-remove').addEventListener('click', () => {
        syncDomToState();
        formState.phases.splice(idx, 1);
        render();
      });
    });

    // Milestone controls (preserve scroll!)
    root.querySelector('#btn-add-milestone').addEventListener('click', () => {
      syncDomToState();
      formState.milestones.push({
        name: '',
        targetDate: formState.plannedEndDate || defaultEnd,
        actualDate: '',
        isCompleted: false,
      });
      render();
    });

    root.querySelectorAll('.milestone-card').forEach((card) => {
      const idx = Number(card.dataset.msIdx);
      card.querySelector('.ms-remove').addEventListener('click', () => {
        syncDomToState();
        formState.milestones.splice(idx, 1);
        render();
      });
    });

    // Delete Project
    root.querySelector('#btn-delete-project')?.addEventListener('click', () => {
      openDeleteConfirmDialog(project, async () => {
        await api.deleteProject(project.id);
        close();
        onToast('success', `Project ${project.projectCode} was permanently deleted.`);
        onDeleted();
      });
    });

    // Save Project
    root.querySelector('#drawer-save').addEventListener('click', async () => {
      syncDomToState();
      fieldErrors = {};
      topError = '';

      if (!formState.projectCode.trim()) fieldErrors.projectCode = 'Project Code is required.';
      if (!formState.projectName.trim()) fieldErrors.projectName = 'Project Name is required.';
      if (!formState.clientEngagementName.trim())
        fieldErrors.clientEngagement = 'Client Engagement is required.';
      if (!formState.projectOwner.trim()) fieldErrors.projectOwner = 'Project Owner / PM is required.';
      if (!formState.plannedStartDate || !formState.plannedEndDate) {
        fieldErrors.plannedRange = 'Both Planned Start Date and Planned End Date are required.';
      } else if (formState.plannedEndDate < formState.plannedStartDate) {
        fieldErrors.plannedRange = 'End date cannot be earlier than start date.';
      }

      if (isEdit) {
        if (!formState.actualStartDate && formState.actualEndDate) {
          fieldErrors.actualRange = 'Start Date is required when End Date is set.';
        } else if (
          formState.actualStartDate &&
          formState.actualEndDate &&
          formState.actualEndDate < formState.actualStartDate
        ) {
          fieldErrors.actualRange = 'End date cannot be earlier than start date.';
        }
      }

      formState.phases.forEach((ph, idx) => {
        if (!ph.name.trim()) fieldErrors[`phase_${idx}_name`] = 'Phase name is required.';
        if (!isValidWholePercent(ph.progressPercent)) {
          fieldErrors[`phase_${idx}_pct`] = PHASE_PCT_ERROR_MSG;
        }
        if (!ph.plannedStartDate || !ph.plannedEndDate) {
          fieldErrors[`phase_${idx}_plan`] = 'Both Start and End dates are required.';
        } else if (ph.plannedEndDate < ph.plannedStartDate) {
          fieldErrors[`phase_${idx}_plan`] = 'End date cannot be earlier than start date.';
        }
        if (isEdit) {
          if (!ph.actualStartDate && ph.actualEndDate) {
            fieldErrors[`phase_${idx}_act`] = 'Start Date is required when End Date is set.';
          } else if (ph.actualStartDate && ph.actualEndDate && ph.actualEndDate < ph.actualStartDate) {
            fieldErrors[`phase_${idx}_act`] = 'End date cannot be earlier than start date.';
          }
        }
      });

      if (Object.keys(fieldErrors).length > 0) {
        topError = 'Please fix the highlighted errors before saving.';
        render({ scrollToFirstError: true });
        return;
      }

      const payload = {
        projectCode: formState.projectCode.trim(),
        projectName: formState.projectName.trim(),
        technology: formState.technology,
        sbu: formState.sbu,
        clientEngagementId: formState.clientEngagementId || null,
        clientEngagementName: formState.clientEngagementName.trim(),
        chargingType: formState.chargingType,
        projectOwner: formState.projectOwner.trim(),
        status: formState.status,
        ragHealth: formState.ragHealth,
        plannedStartDate: formState.plannedStartDate,
        plannedEndDate: formState.plannedEndDate,
        actualStartDate: isEdit ? formState.actualStartDate || null : null,
        actualEndDate: isEdit ? formState.actualEndDate || null : null,
        remarks: formState.remarks.trim() || null,
        phases: formState.phases.map((ph, idx) => ({
          name: ph.name.trim(),
          sortOrder: idx,
          plannedStartDate: ph.plannedStartDate,
          plannedEndDate: ph.plannedEndDate,
          actualStartDate: isEdit ? ph.actualStartDate || null : null,
          actualEndDate: isEdit ? ph.actualEndDate || null : null,
          progressPercent: Number(String(ph.progressPercent).trim()),
          status: ph.status,
        })),
        milestones: formState.milestones
          .filter((ms) => ms.name.trim() && ms.targetDate)
          .map((ms) => ({
            name: ms.name.trim(),
            targetDate: ms.targetDate,
            actualDate: ms.actualDate || null,
            isCompleted: Boolean(ms.isCompleted),
          })),
      };

      const saveBtn = root.querySelector('#drawer-save');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      try {
        if (isEdit) {
          await api.updateProject(formState.id, payload);
          onToast('success', `Updated project ${payload.projectCode}.`);
        } else {
          await api.createProject(payload);
          onToast('success', `Created project ${payload.projectCode}.`);
        }
        close();
        onSaved();
      } catch (err) {
        if (err.status === 409) {
          fieldErrors.projectCode = err.message;
        }
        topError = err.message || 'Unable to save project.';
        render({ scrollToFirstError: true });
      }
    });
  };

  render();
  root.querySelector('#f-code')?.focus();
}

function renderReadOnlyDrawer(root, p) {
  const close = () => {
    root.innerHTML = '';
  };

  const phasesRows = (p.phases || [])
    .map(
      (ph) => `
      <tr>
        <td>${escapeHtml(ph.name)}</td>
        <td>${escapeHtml(formatDateRangeDisplay(ph.plannedStartDate, ph.plannedEndDate, false))}</td>
        <td>${escapeHtml(formatDateRangeDisplay(ph.actualStartDate, ph.actualEndDate, true) || '—')}</td>
        <td><span class="subtle-label ${statusBadgeClass(ph.status)}">${escapeHtml(ph.status)}</span></td>
        <td style="text-align:right;">${ph.progressPercent}%</td>
      </tr>`
    )
    .join('');

  const msRows = (p.milestones || [])
    .map(
      (ms) => `
      <tr>
        <td>${escapeHtml(ms.name)}</td>
        <td>${escapeHtml(ms.targetDate)}</td>
        <td>${escapeHtml(ms.actualDate || '—')}</td>
        <td><span class="subtle-label ${ms.isCompleted ? 'badge-success' : 'badge-default'}">${ms.isCompleted ? 'Completed' : 'Pending'}</span></td>
      </tr>`
    )
    .join('');

  root.innerHTML = `
    <div class="modal-backdrop drawer-backdrop" id="ro-drawer-backdrop">
      <div class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="ro-title">
        <div class="modal-header">
          <h2 id="ro-title">Project Details — ${escapeHtml(p.projectCode)}</h2>
          <button type="button" class="icon-btn" id="ro-close" aria-label="Close drawer">${Icons.dismiss()}</button>
        </div>
        <div class="modal-body">
          <div class="def-grid">
            <div class="def-item"><span class="def-label">Project Name</span><span class="def-value">${escapeHtml(p.projectName)}</span></div>
            <div class="def-item"><span class="def-label">Project Code</span><span class="def-value">${escapeHtml(p.projectCode)}</span></div>
            <div class="def-item"><span class="def-label">Technology</span><span class="def-value">${escapeHtml(p.technology)}</span></div>
            <div class="def-item"><span class="def-label">SBU</span><span class="def-value">${escapeHtml(p.sbu)}</span></div>
            <div class="def-item"><span class="def-label">Client Engagement</span><span class="def-value">${escapeHtml(p.clientEngagement?.name || '—')}</span></div>
            <div class="def-item"><span class="def-label">Charging Type</span><span class="def-value">${escapeHtml(p.chargingType)}</span></div>
            <div class="def-item"><span class="def-label">Project Owner / PM</span><span class="def-value">${escapeHtml(p.projectOwner)}</span></div>
            <div class="def-item"><span class="def-label">Status / RAG</span><span class="def-value"><span class="subtle-label ${statusBadgeClass(p.status)}">${escapeHtml(p.status)}</span> ${ragBadgeHtml(p.ragHealth)}</span></div>
            <div class="def-item"><span class="def-label">Planned Date Range</span><span class="def-value">${escapeHtml(formatDateRangeDisplay(p.plannedStartDate, p.plannedEndDate, false))}</span></div>
            <div class="def-item"><span class="def-label">Actual Date Range</span><span class="def-value">${escapeHtml(formatDateRangeDisplay(p.actualStartDate, p.actualEndDate, true) || '—')}</span></div>
            <div class="def-item"><span class="def-label">Project % Progress</span><span class="def-value">${p.progressPercent} %</span></div>
            <div class="def-item"><span class="def-label">Remarks</span><span class="def-value">${escapeHtml(p.remarks || '—')}</span></div>
          </div>

          <div>
            <h3 class="section-heading" style="margin-bottom:8px;">Lifecycle Phases</h3>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Phase</th><th>Planned</th><th>Actual</th><th>Status</th><th style="text-align:right;">%</th></tr></thead>
                <tbody>${phasesRows || '<tr><td colspan="5">No phases</td></tr>'}</tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 class="section-heading" style="margin-bottom:8px;">Milestones</h3>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Milestone</th><th>Target Date</th><th>Actual Date</th><th>Status</th></tr></thead>
                <tbody>${msRows || '<tr><td colspan="4">No milestones</td></tr>'}</tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <div class="modal-footer-right">
            <button type="button" class="btn btn-outline btn-reg" id="ro-close-btn">Close</button>
          </div>
        </div>
      </div>
    </div>`;

  root.querySelector('#ro-close').addEventListener('click', close);
  root.querySelector('#ro-close-btn').addEventListener('click', close);
  root.querySelector('#ro-close').focus();
  root.querySelector('#ro-drawer-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'ro-drawer-backdrop') close();
  });
}

export function openExcelImportModal({ onImported, onToast }) {
  const root = modalRoot();
  let selectedFile = null;
  let updateExisting = false;
  let uploading = false;
  let fileError = '';
  let serverErrorMessage = '';
  let rowErrors = [];

  const close = () => {
    root.innerHTML = '';
  };

  const validateFile = (file) => {
    fileError = '';
    serverErrorMessage = '';
    rowErrors = [];
    if (!file) {
      selectedFile = null;
      return;
    }
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 10 * 1024 * 1024) {
      selectedFile = file;
      fileError = 'Unsupported file format. Please upload a .xlsx file up to 10 MB.';
      return;
    }
    selectedFile = file;
  };

  const render = () => {
    const canSubmit = Boolean(selectedFile) && !fileError && !uploading;
    const sizeKb = selectedFile ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB` : '';

    root.innerHTML = `
      <div class="modal-backdrop" id="excel-import-backdrop">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="imp-title">
          <div class="modal-header">
            <h2 id="imp-title">Import Projects from Excel</h2>
            <button type="button" class="icon-btn" id="imp-close" aria-label="Close modal">${Icons.dismiss()}</button>
          </div>
          <div class="modal-body">
            <div class="template-strip">
              <div>
                <div style="font-weight:600;">Need the standardized Excel format?</div>
                <div style="font-size:12px;color:var(--color-text-muted);">Includes Projects, Phases, Milestones, and Reference sheets.</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" id="btn-dl-template">${Icons.download()} Download Template</button>
            </div>

            <div class="dropzone" id="excel-dropzone">
              <span>${Icons.upload(24)}</span>
              <div>
                Drop your Excel file here, or <button type="button" class="dropzone-link" id="btn-browse-file">select from your device</button>
              </div>
              <div style="font-size:13px;color:var(--color-text-muted);">Supported format: .xlsx only, up to 10 MB (max 1 workbook per import)</div>
              <input type="file" id="excel-file-input" accept=".xlsx" class="hidden" />
            </div>

            ${
              selectedFile
                ? `<div class="file-card">
                    <div class="file-card-info">
                      <span style="color:${fileError || serverErrorMessage ? 'var(--color-error)' : 'var(--color-brand-primary)'};">
                        ${fileError || serverErrorMessage ? Icons.docError() : Icons.docTable()}
                      </span>
                      <div style="min-width:0;">
                        <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(selectedFile.name)}</div>
                        <div style="font-size:12px;color:${fileError ? 'var(--color-error)' : 'var(--color-text-muted)'};">
                          ${fileError ? escapeHtml(fileError) : uploading ? 'Uploading & validating...' : sizeKb}
                        </div>
                      </div>
                    </div>
                    <button type="button" class="icon-btn danger" id="btn-remove-file" aria-label="Remove selected file">${Icons.delete()}</button>
                    ${uploading ? '<div class="file-card-progress"><div class="file-card-progress-fill" style="width:75%;"></div></div>' : ''}
                  </div>`
                : ''
            }

            <div class="import-option-box">
              <input type="checkbox" id="chk-update-existing" ${updateExisting ? 'checked' : ''} />
              <div>
                <label for="chk-update-existing" style="font-weight:600;cursor:pointer;">Update existing projects</label>
                <div style="font-size:12px;color:var(--color-text-muted);margin-top:2px;">
                  Off by default: rows with an existing Project Code will be flagged as duplicates and block the import. Turn on to update matching projects by Project Code.
                </div>
              </div>
            </div>

            ${serverErrorMessage ? renderBannerAlert({ variant: 'error', message: serverErrorMessage }) : ''}

            ${
              rowErrors.length > 0
                ? `<div class="data-table-wrap">
                    <table class="data-table" aria-label="Excel import validation errors">
                      <thead>
                        <tr>
                          <th style="width:90px;">Sheet</th>
                          <th style="width:60px;text-align:right;">Row</th>
                          <th style="width:140px;">Field</th>
                          <th>Error Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${rowErrors
                          .map(
                            (e) => `
                            <tr>
                              <td>${escapeHtml(e.sheet)}</td>
                              <td style="text-align:right;">${escapeHtml(e.row)}</td>
                              <td>${escapeHtml(e.field)}</td>
                              <td>${escapeHtml(e.message)}</td>
                            </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
                : ''
            }
          </div>
          <div class="modal-footer">
            <div class="modal-footer-right">
              <button type="button" class="btn btn-label btn-reg" id="imp-cancel">Cancel</button>
              <button type="button" class="btn btn-primary btn-reg" id="imp-submit" ${canSubmit ? '' : 'disabled'}>
                ${uploading ? 'Importing...' : 'Import Projects'}
              </button>
            </div>
          </div>
        </div>
      </div>`;

    root.querySelector('#imp-close').addEventListener('click', close);
    root.querySelector('#imp-cancel').addEventListener('click', close);
    root.querySelector('#excel-import-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'excel-import-backdrop' && !uploading) close();
    });

    root.querySelector('#btn-dl-template').addEventListener('click', async () => {
      try {
        await api.downloadTemplate();
      } catch (err) {
        onToast('error', err.message || 'Failed to download template.');
      }
    });

    const fileInput = root.querySelector('#excel-file-input');
    const dropzone = root.querySelector('#excel-dropzone');
    root.querySelector('#btn-browse-file').addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput.click();
    });
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      if (e.dataTransfer.files?.[0]) {
        validateFile(e.dataTransfer.files[0]);
        render();
      }
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files?.[0]) {
        validateFile(fileInput.files[0]);
        render();
      }
    });

    root.querySelector('#btn-remove-file')?.addEventListener('click', () => {
      selectedFile = null;
      fileError = '';
      serverErrorMessage = '';
      rowErrors = [];
      render();
    });

    root.querySelector('#chk-update-existing').addEventListener('change', (e) => {
      updateExisting = e.target.checked;
    });

    root.querySelector('#imp-submit').addEventListener('click', async () => {
      if (!selectedFile || fileError) return;
      uploading = true;
      serverErrorMessage = '';
      rowErrors = [];
      render();
      try {
        const res = await api.importExcel(selectedFile, updateExisting);
        close();
        onToast(
          'success',
          `Import complete: ${res.created} created, ${res.updated} updated, ${res.engagementsCreated} new engagement(s).`
        );
        onImported();
      } catch (err) {
        uploading = false;
        serverErrorMessage = err.message || 'Excel import failed.';
        rowErrors = Array.isArray(err.errors) ? err.errors : [];
        render();
      }
    });
  };

  render();
  root.querySelector('#btn-dl-template')?.focus();
}
