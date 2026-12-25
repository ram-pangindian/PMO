import { escapeHtml } from './ui.js';
import { Icons } from './icons.js';

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function formatIsoToUs(isoStr) {
  if (!isoStr || typeof isoStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
    return '';
  }
  const [y, m, d] = isoStr.split('-');
  return `${m}/${d}/${y}`;
}

export function formatDateRangeDisplay(startIso, endIso, isOptional = false) {
  const s = formatIsoToUs(startIso);
  const e = formatIsoToUs(endIso);
  if (!s && !e) return '';
  if (s && e) return `${s} – ${e}`;
  if (s && !e && isOptional) return `${s} – Ongoing`;
  return s || e;
}

function toIsoUtc(year, monthIdx, day) {
  const dt = new Date(Date.UTC(year, monthIdx, day));
  return dt.toISOString().slice(0, 10);
}

function parseIsoParts(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}

function addDaysIso(iso, deltaDays) {
  const p = parseIsoParts(iso);
  if (!p) return iso;
  const dt = new Date(Date.UTC(p.year, p.month, p.day + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatAriaDate(iso) {
  const p = parseIsoParts(iso);
  if (!p) return iso;
  return `${MONTHS_LONG[p.month]} ${p.day}, ${p.year}`;
}

/**
 * Renders a Style — Outlined Date Range field (per Roles/UIUX/components/form-inputs.md).
 */
export function renderOutlinedDateRange({
  id,
  label,
  required = false,
  startDate = '',
  endDate = '',
  error = '',
  supportingText = '',
  dataAttr = '',
  disabled = false,
}) {
  const displayVal = formatDateRangeDisplay(startDate, endDate, !required);
  const hasVal = Boolean(displayVal);
  const helpId = `${id}-help`;
  const hasError = Boolean(error);

  return `
    <div class="outlined-field date-range-field ${hasVal ? 'has-value' : ''} ${hasError ? 'has-error' : ''} ${disabled ? 'is-disabled' : ''}" data-dr-id="${escapeHtml(id)}" data-dr-required="${required ? 'true' : 'false'}" ${dataAttr}>
      <div class="outlined-box date-range-trigger ${disabled ? 'is-disabled' : ''}" role="button" tabindex="${disabled ? '-1' : '0'}" id="${escapeHtml(id)}" aria-haspopup="dialog" aria-expanded="false" aria-describedby="${escapeHtml(helpId)}" aria-invalid="${hasError ? 'true' : 'false'}" ${disabled ? 'aria-disabled="true"' : ''}>
        <span class="outlined-label">${escapeHtml(label)}${required ? ' <span class="req-star">*</span>' : ''}</span>
        <span class="date-range-value">${escapeHtml(displayVal)}</span>
        <span class="outlined-trailing-icon" aria-hidden="true">${Icons.calendar(18)}</span>
      </div>
      <div class="outlined-helper ${hasError ? 'is-error' : ''}" id="${escapeHtml(helpId)}" ${hasError ? 'role="alert"' : ''}>
        ${escapeHtml(hasError ? error : supportingText)}
      </div>
    </div>`;
}

let activePopoverCleanup = null;

export function closeActiveDateRangePopover() {
  if (activePopoverCleanup) {
    activePopoverCleanup();
    activePopoverCleanup = null;
  }
}

export function isDateRangePopoverOpen() {
  return Boolean(activePopoverCleanup);
}

/**
 * Binds click & keyboard visual calendar-grid popover triggers for all `.date-range-field` controls.
 */
export function bindDateRangeControls(scopeEl, getRange, onApply) {
  scopeEl.querySelectorAll('.date-range-field').forEach((fieldEl) => {
    const trigger = fieldEl.querySelector('.date-range-trigger');
    const drId = fieldEl.dataset.drId;
    const isRequired = fieldEl.dataset.drRequired === 'true';

    const openPopover = (ev) => {
      if (trigger.getAttribute('aria-disabled') === 'true' || trigger.classList.contains('is-disabled')) {
        return;
      }
      ev.stopPropagation();
      const alreadyOpen = fieldEl.querySelector('.date-range-popover');
      closeActiveDateRangePopover();
      if (alreadyOpen) return;

      const current = getRange(drId) || { startDate: '', endDate: '' };
      let draftStart = current.startDate || '';
      let draftEnd = current.endDate || '';

      const today = new Date();
      const initParts = parseIsoParts(draftStart) || {
        year: today.getFullYear(),
        month: today.getMonth(),
        day: today.getDate(),
      };
      let viewYear = initParts.year;
      let viewMonth = initParts.month;
      let focusedIso = draftStart || toIsoUtc(viewYear, viewMonth, initParts.day);

      const pop = document.createElement('div');
      pop.className = 'date-range-popover';
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-modal', 'false');
      pop.setAttribute(
        'aria-label',
        isRequired ? 'Select Planned Date Range' : 'Select Actual Date Range'
      );

      const canCommit = () => {
        if (isRequired) return Boolean(draftStart && draftEnd && draftEnd >= draftStart);
        return Boolean(draftStart && (!draftEnd || draftEnd >= draftStart));
      };

      const renderCalendar = (focusDayIso = null) => {
        const currYear = today.getFullYear();
        const startYear = parseIsoParts(draftStart)?.year ?? currYear;
        const endYear = parseIsoParts(draftEnd)?.year ?? currYear;
        const minYear = Math.min(currYear - 5, startYear - 1, viewYear - 1);
        const maxYear = Math.max(currYear + 5, endYear + 1, viewYear + 1);

        const monthOptions = MONTHS_SHORT.map(
          (m, idx) => `<option value="${idx}" ${idx === viewMonth ? 'selected' : ''}>${m}</option>`
        ).join('');

        let yearOptions = '';
        for (let y = minYear; y <= maxYear; y++) {
          yearOptions += `<option value="${y}" ${y === viewYear ? 'selected' : ''}>${y}</option>`;
        }

        const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
        const cellsHtml = [];
        for (let i = 0; i < 42; i++) {
          const dayNum = i - firstWeekday + 1;
          const cellDate = new Date(Date.UTC(viewYear, viewMonth, dayNum));
          const iso = cellDate.toISOString().slice(0, 10);
          const inCurrentMonth = cellDate.getUTCMonth() === viewMonth;
          const isStart = Boolean(draftStart && iso === draftStart);
          const isEnd = Boolean(draftEnd && iso === draftEnd);
          const isSingle = isStart && (!draftEnd || isEnd);
          const isInRange = Boolean(draftStart && draftEnd && iso > draftStart && iso < draftEnd);
          const isFocused = iso === focusedIso;

          const cellCls = [
            'cal-cell',
            isInRange ? 'in-range' : '',
            isStart && draftEnd && !isSingle ? 'range-start' : '',
            isEnd && draftStart && !isSingle ? 'range-end' : '',
          ]
            .filter(Boolean)
            .join(' ');

          const btnCls = [
            'cal-day-btn',
            !inCurrentMonth ? 'is-adjacent' : '',
            isStart || isEnd ? 'is-endpoint' : '',
            isFocused && (isStart || isEnd) ? 'is-active-endpoint' : '',
          ]
            .filter(Boolean)
            .join(' ');

          cellsHtml.push(`
            <div class="${cellCls}" role="gridcell">
              <button type="button"
                class="${btnCls}"
                data-iso="${iso}"
                tabindex="${isFocused ? '0' : '-1'}"
                aria-label="${formatAriaDate(iso)}"
                aria-selected="${isStart || isEnd || isInRange ? 'true' : 'false'}">
                ${cellDate.getUTCDate()}
              </button>
            </div>`);
        }

        const previewText = draftStart
          ? formatDateRangeDisplay(draftStart, draftEnd, !isRequired)
          : isRequired
            ? 'Select start and end date'
            : 'Select start date (leave end blank for Ongoing)';

        pop.innerHTML = `
          <div class="cal-header">
            <div class="cal-nav-group">
              <button type="button" class="icon-btn cal-prev-month" aria-label="Previous month">${Icons.chevronLeft()}</button>
              <select class="cal-select cal-month-select" aria-label="Select month">${monthOptions}</select>
              <button type="button" class="icon-btn cal-next-month" aria-label="Next month">${Icons.chevronRight()}</button>
            </div>
            <div class="cal-nav-group">
              <button type="button" class="icon-btn cal-prev-year" aria-label="Previous year">${Icons.chevronLeft()}</button>
              <select class="cal-select cal-year-select" aria-label="Select year">${yearOptions}</select>
              <button type="button" class="icon-btn cal-next-year" aria-label="Next year">${Icons.chevronRight()}</button>
            </div>
          </div>
          <div class="cal-weekdays" role="row">
            ${WEEKDAYS.map((w) => `<div class="cal-weekday" role="columnheader">${w}</div>`).join('')}
          </div>
          <div class="cal-grid" role="grid" aria-label="${MONTHS_LONG[viewMonth]} ${viewYear}">
            ${cellsHtml.join('')}
          </div>
          <div class="cal-preview" aria-live="polite">${escapeHtml(previewText)}</div>
          <div class="dr-pop-footer">
            ${!isRequired ? '<button type="button" class="btn btn-label btn-sm dr-clear-btn">Clear</button>' : '<span></span>'}
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-outline btn-sm dr-cancel-btn">Cancel</button>
              <button type="button" class="btn btn-primary btn-sm dr-set-btn" ${canCommit() ? '' : 'disabled'}>Set</button>
            </div>
          </div>`;

        // Navigation handlers
        pop.querySelector('.cal-prev-month').addEventListener('click', () => {
          viewMonth -= 1;
          if (viewMonth < 0) {
            viewMonth = 11;
            viewYear -= 1;
          }
          renderCalendar();
        });
        pop.querySelector('.cal-next-month').addEventListener('click', () => {
          viewMonth += 1;
          if (viewMonth > 11) {
            viewMonth = 0;
            viewYear += 1;
          }
          renderCalendar();
        });
        pop.querySelector('.cal-month-select').addEventListener('change', (e) => {
          viewMonth = Number(e.target.value);
          renderCalendar();
        });
        pop.querySelector('.cal-prev-year').addEventListener('click', () => {
          viewYear -= 1;
          renderCalendar();
        });
        pop.querySelector('.cal-next-year').addEventListener('click', () => {
          viewYear += 1;
          renderCalendar();
        });
        pop.querySelector('.cal-year-select').addEventListener('change', (e) => {
          viewYear = Number(e.target.value);
          renderCalendar();
        });

        // Day click & arrow-key navigation
        const selectDay = (iso) => {
          focusedIso = iso;
          const p = parseIsoParts(iso);
          if (p) {
            viewYear = p.year;
            viewMonth = p.month;
          }
          if (!draftStart || (draftStart && draftEnd)) {
            draftStart = iso;
            draftEnd = '';
          } else if (iso < draftStart) {
            draftStart = iso;
            draftEnd = '';
          } else {
            draftEnd = iso;
          }
          renderCalendar(iso);
        };

        pop.querySelectorAll('.cal-day-btn').forEach((btn) => {
          btn.addEventListener('click', () => selectDay(btn.dataset.iso));
          btn.addEventListener('keydown', (e) => {
            let delta = 0;
            if (e.key === 'ArrowLeft') delta = -1;
            else if (e.key === 'ArrowRight') delta = 1;
            else if (e.key === 'ArrowUp') delta = -7;
            else if (e.key === 'ArrowDown') delta = 7;
            if (delta !== 0) {
              e.preventDefault();
              const nextIso = addDaysIso(btn.dataset.iso, delta);
              const np = parseIsoParts(nextIso);
              focusedIso = nextIso;
              if (np) {
                viewYear = np.year;
                viewMonth = np.month;
              }
              renderCalendar(nextIso);
            }
          });
        });

        // Footer buttons
        pop.querySelector('.dr-clear-btn')?.addEventListener('click', () => {
          closeActiveDateRangePopover();
          onApply(drId, { startDate: '', endDate: '' });
          trigger.focus();
        });
        pop.querySelector('.dr-cancel-btn').addEventListener('click', () => {
          closeActiveDateRangePopover();
          trigger.focus();
        });
        pop.querySelector('.dr-set-btn').addEventListener('click', () => {
          if (!canCommit()) return;
          closeActiveDateRangePopover();
          onApply(drId, { startDate: draftStart, endDate: draftEnd });
          trigger.focus();
        });

        if (focusDayIso) {
          pop.querySelector(`.cal-day-btn[data-iso="${focusDayIso}"]`)?.focus();
        }
      };

      pop.addEventListener('click', (e) => e.stopPropagation());
      fieldEl.appendChild(pop);
      renderCalendar(focusedIso);

      // Smart upward/downward & right-edge positioning
      const trigRect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - trigRect.bottom;
      if (spaceBelow < 340) {
        pop.classList.add('flip-up');
      }
      if (trigRect.left + 312 > window.innerWidth - 16) {
        pop.classList.add('align-right');
      }

      trigger.setAttribute('aria-expanded', 'true');
      fieldEl.classList.add('is-focused');

      const onDocClick = (e) => {
        if (!fieldEl.contains(e.target)) closeActiveDateRangePopover();
      };
      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          closeActiveDateRangePopover();
          trigger.focus();
        }
      };

      setTimeout(() => {
        document.addEventListener('click', onDocClick);
        document.addEventListener('keydown', onKeyDown, true);
      }, 0);

      activePopoverCleanup = () => {
        pop.remove();
        trigger.setAttribute('aria-expanded', 'false');
        fieldEl.classList.remove('is-focused');
        document.removeEventListener('click', onDocClick);
        document.removeEventListener('keydown', onKeyDown, true);
      };
    };

    trigger.addEventListener('click', openPopover);
    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPopover(e);
      }
    });
  });
}
