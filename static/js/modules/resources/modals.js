// Resources Module Modals: Import Jira Tempo CSV & Import History Management

import { Icons } from '../../shared/icons.js';
import { escapeHtml } from '../../shared/ui.js';
import { renderBannerAlert, showToasterAlert } from '../../shared/alerts.js';
import {
  clearAllWorklogs,
  deleteImportBatch,
  fetchImportBatches,
  importResourcesCsv,
} from './api.js';

let activeModalEscHandler = null;
let activeConfirmEscHandler = null;

function detachModalEsc() {
  if (activeModalEscHandler) {
    document.removeEventListener('keydown', activeModalEscHandler);
    activeModalEscHandler = null;
  }
}

function detachConfirmEsc() {
  if (activeConfirmEscHandler) {
    document.removeEventListener('keydown', activeConfirmEscHandler);
    activeConfirmEscHandler = null;
  }
}

function closeModal(restoreEl = null) {
  detachModalEsc();
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  if (restoreEl && typeof restoreEl.focus === 'function' && document.contains(restoreEl)) {
    restoreEl.focus();
  }
}

function closeConfirm(restoreEl = null) {
  detachConfirmEsc();
  const root = document.getElementById('confirm-root');
  if (root) root.innerHTML = '';
  if (restoreEl && typeof restoreEl.focus === 'function' && document.contains(restoreEl)) {
    restoreEl.focus();
  }
}

function openConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm }) {
  const root = document.getElementById('confirm-root');
  if (!root) return;
  const previouslyFocused = document.activeElement;

  root.innerHTML = `
    <div class="modal-backdrop confirm-backdrop" id="res-confirm-backdrop">
      <div class="modal-panel confirm-sm" role="alertdialog" aria-modal="true" aria-labelledby="res-confirm-title">
        <div class="modal-header">
          <h2 id="res-confirm-title">${escapeHtml(title)}</h2>
          <button type="button" class="icon-btn" id="res-confirm-close" aria-label="Close dialog">${Icons.dismiss()}</button>
        </div>
        <div class="modal-body">
          <p class="res-confirm-text">${escapeHtml(message)}</p>
        </div>
        <div class="modal-footer">
          <div class="modal-footer-right">
            <button type="button" class="btn btn-outline btn-sm" id="res-confirm-cancel">Cancel</button>
            <button type="button" class="btn btn-danger-primary btn-sm" id="res-confirm-ok">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    </div>`;

  const dismiss = () => closeConfirm(previouslyFocused);
  detachConfirmEsc();
  activeConfirmEscHandler = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      dismiss();
    }
  };
  document.addEventListener('keydown', activeConfirmEscHandler);

  root.querySelector('#res-confirm-close').addEventListener('click', dismiss);
  root.querySelector('#res-confirm-cancel').addEventListener('click', dismiss);
  root.querySelector('#res-confirm-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'res-confirm-backdrop') dismiss();
  });
  root.querySelector('#res-confirm-ok').addEventListener('click', async () => {
    const btn = root.querySelector('#res-confirm-ok');
    btn.disabled = true;
    try {
      await onConfirm();
      dismiss();
    } catch (err) {
      btn.disabled = false;
      showToasterAlert('error', err.message || 'Action failed.');
    }
  });

  root.querySelector('#res-confirm-cancel')?.focus();
}

function formatUploadedAt(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function openImportCsvModal({ onSuccess }) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  const previouslyFocused = document.activeElement;

  let selectedFile = null;
  let errorMsg = '';
  let isUploading = false;

  const dismiss = () => {
    if (!isUploading) closeModal(previouslyFocused);
  };

  detachModalEsc();
  activeModalEscHandler = (e) => {
    if (e.key === 'Escape' && !document.getElementById('confirm-root')?.innerHTML) {
      dismiss();
    }
  };
  document.addEventListener('keydown', activeModalEscHandler);

  const render = (shouldFocus = false) => {
    root.innerHTML = `
      <div class="modal-backdrop" id="res-import-backdrop">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="res-import-title">
          <div class="modal-header">
            <h2 id="res-import-title">Import Jira Tempo CSV</h2>
            <button type="button" class="icon-btn" id="res-import-close" aria-label="Close modal">${Icons.dismiss()}</button>
          </div>
          <div class="modal-body">
            ${errorMsg ? renderBannerAlert({ variant: 'error', message: errorMsg }) : ''}
            <div class="res-import-note">
              ${Icons.info()}
              <span>Re-uploading a CSV automatically replaces existing worklogs within the uploaded file's date range to prevent double-counting.</span>
            </div>

            <div class="dropzone res-dropzone ${selectedFile ? 'has-file' : ''}" id="res-csv-dropzone" tabindex="0" role="button" aria-label="Select or drop a Jira Tempo CSV file">
              <input type="file" id="res-csv-input" accept=".csv,text/csv" class="sr-only" />
              <div class="res-dropzone-icon">${Icons.upload(28)}</div>
              <div class="res-dropzone-title">${selectedFile ? escapeHtml(selectedFile.name) : 'Drop Jira Tempo CSV here or click to browse'}</div>
              <div class="res-dropzone-sub">${selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready to import` : 'Accepts .csv Tempo worklog exports (tolerates extra & duplicate columns)'}</div>
            </div>
          </div>
          <div class="modal-footer">
            <div class="modal-footer-right">
              <button type="button" class="btn btn-outline btn-reg" id="res-import-cancel" ${isUploading ? 'disabled' : ''}>Cancel</button>
              <button type="button" class="btn btn-primary btn-reg" id="res-import-submit" ${!selectedFile || isUploading ? 'disabled' : ''}>
                ${isUploading ? 'Importing…' : 'Import Worklogs'}
              </button>
            </div>
          </div>
        </div>
      </div>`;

    const backdrop = root.querySelector('#res-import-backdrop');
    const fileInput = root.querySelector('#res-csv-input');
    const dropzone = root.querySelector('#res-csv-dropzone');

    const pickFile = (file) => {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.csv')) {
        errorMsg = 'Only .csv files are supported for Jira Tempo worklog import.';
        selectedFile = null;
      } else {
        errorMsg = '';
        selectedFile = file;
      }
      render(false);
    };

    root.querySelector('#res-import-close').addEventListener('click', dismiss);
    root.querySelector('#res-import-cancel').addEventListener('click', dismiss);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) dismiss();
    });

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      pickFile(e.dataTransfer?.files?.[0]);
    });
    fileInput.addEventListener('change', (e) => pickFile(e.target.files?.[0]));

    root.querySelector('#res-import-submit').addEventListener('click', async () => {
      if (!selectedFile || isUploading) return;
      isUploading = true;
      errorMsg = '';
      render(false);
      try {
        const res = await importResourcesCsv(selectedFile);
        closeModal(previouslyFocused);
        const replacedNote = res.replacedRows > 0 ? ` (${res.replacedRows} overlapping rows replaced)` : '';
        showToasterAlert(
          res.epicExceptionCount > 0 ? 'warning' : 'success',
          `Imported ${res.importedRows} worklogs (${res.totalHours} h, ${res.uniqueResources} resources)${replacedNote}.${res.epicExceptionCount > 0 ? ` ${res.epicExceptionCount} Epic exception(s) flagged.` : ''}`
        );
        onSuccess?.(res);
      } catch (err) {
        isUploading = false;
        errorMsg = err.message || 'CSV import failed.';
        render(false);
      }
    });

    if (shouldFocus) {
      dropzone?.focus();
    }
  };

  render(true);
}

export async function openImportHistoryModal({ isAdmin, onChanged }) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  const previouslyFocused = document.activeElement;

  let batches = [];
  let loading = true;
  let errorMsg = '';

  const dismiss = () => closeModal(previouslyFocused);

  detachModalEsc();
  activeModalEscHandler = (e) => {
    if (e.key === 'Escape' && !document.getElementById('confirm-root')?.innerHTML) {
      dismiss();
    }
  };
  document.addEventListener('keydown', activeModalEscHandler);

  const render = (shouldFocus = false) => {
    const rowsHtml = batches.length
      ? `
        <div class="res-table-wrap">
          <table class="res-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Uploaded</th>
                <th>Date Range</th>
                <th class="num">Rows</th>
                <th class="num">Total Hours</th>
                ${isAdmin ? '<th class="num">Action</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${batches
                .map(
                  (b) => `
                <tr>
                  <td class="res-file-cell">${escapeHtml(b.fileName)}</td>
                  <td class="res-muted-cell">${escapeHtml(formatUploadedAt(b.uploadedAt))}</td>
                  <td class="res-mono">${escapeHtml(b.minDate)} – ${escapeHtml(b.maxDate)}</td>
                  <td class="num">${b.activeRows}${b.activeRows !== b.rowCount ? ` <span class="res-muted-cell">/ ${b.rowCount}</span>` : ''}</td>
                  <td class="num">${Number(b.totalHours).toLocaleString(undefined, { maximumFractionDigits: 2 })} h</td>
                  ${
                    isAdmin
                      ? `<td class="num"><button type="button" class="icon-btn danger" data-delete-batch="${escapeHtml(b.id)}" title="Delete batch" aria-label="Delete import batch ${escapeHtml(b.fileName)}">${Icons.delete()}</button></td>`
                      : ''
                  }
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="res-empty-inline">No CSV import batches recorded yet.</div>`;

    root.innerHTML = `
      <div class="modal-backdrop" id="res-history-backdrop">
        <div class="modal-panel res-modal-lg" role="dialog" aria-modal="true" aria-labelledby="res-history-title">
          <div class="modal-header">
            <h2 id="res-history-title">CSV Import History</h2>
            <button type="button" class="icon-btn" id="res-history-close" aria-label="Close modal">${Icons.dismiss()}</button>
          </div>
          <div class="modal-body">
            ${errorMsg ? renderBannerAlert({ variant: 'error', message: errorMsg }) : ''}
            ${loading ? '<div class="res-empty-inline">Loading import history…</div>' : rowsHtml}
          </div>
          <div class="modal-footer">
            <div>
              ${
                isAdmin && batches.length > 0
                  ? `<button type="button" class="btn btn-danger-outline btn-sm" id="res-clear-all-btn">${Icons.delete()} Clear All Data</button>`
                  : ''
              }
            </div>
            <div class="modal-footer-right">
              <button type="button" class="btn btn-outline btn-sm" id="res-history-done">Close</button>
            </div>
          </div>
        </div>
      </div>`;

    root.querySelector('#res-history-close').addEventListener('click', dismiss);
    root.querySelector('#res-history-done').addEventListener('click', dismiss);
    root.querySelector('#res-history-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'res-history-backdrop') dismiss();
    });

    root.querySelectorAll('[data-delete-batch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const batchId = btn.dataset.deleteBatch;
        const batch = batches.find((b) => b.id === batchId);
        openConfirmDialog({
          title: 'Delete Import Batch',
          message: `Remove "${batch?.fileName || 'this batch'}" and its associated worklogs from Resources?`,
          confirmLabel: 'Delete Batch',
          onConfirm: async () => {
            await deleteImportBatch(batchId);
            showToasterAlert('success', 'Import batch deleted.');
            await loadBatches(false);
            onChanged?.();
          },
        });
      });
    });

    const clearBtn = root.querySelector('#res-clear-all-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        openConfirmDialog({
          title: 'Clear All Resources Data',
          message: 'This will permanently delete all imported Jira Tempo worklogs and import history. Continue?',
          confirmLabel: 'Clear All Data',
          onConfirm: async () => {
            const res = await clearAllWorklogs();
            showToasterAlert('success', `Cleared ${res.deletedRows} worklog rows.`);
            closeModal(previouslyFocused);
            onChanged?.();
          },
        });
      });
    }

    if (shouldFocus) {
      root.querySelector('#res-history-close')?.focus();
    }
  };

  const loadBatches = async (shouldFocus = true) => {
    loading = true;
    errorMsg = '';
    render(shouldFocus);
    try {
      const data = await fetchImportBatches();
      batches = data.batches || [];
    } catch (err) {
      errorMsg = err.message || 'Failed to load import history.';
    } finally {
      loading = false;
      render(false);
    }
  };

  await loadBatches(true);
}
