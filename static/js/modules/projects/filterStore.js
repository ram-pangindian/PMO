// In-Memory Shared Portfolio Filter Store (#/projects <-> #/gantt) — CR-014 (ADR-013)

const MULTI_KEYS = [
  'sbu',
  'technology',
  'chargingType',
  'clientEngagementId',
  'status',
  'ragHealth',
];

let initialized = false;
let defaultFiscalYear = 'FY27';
let version = 0;

let filters = {
  search: '',
  fiscalYear: 'FY27',
  sbu: [],
  technology: [],
  chargingType: [],
  clientEngagementId: [],
  status: [],
  ragHealth: [],
};

function cloneFilters() {
  return {
    search: filters.search,
    fiscalYear: filters.fiscalYear,
    sbu: [...filters.sbu],
    technology: [...filters.technology],
    chargingType: [...filters.chargingType],
    clientEngagementId: [...filters.clientEngagementId],
    status: [...filters.status],
    ragHealth: [...filters.ragHealth],
  };
}

export function initSharedFilters(currentFiscalYear) {
  if (currentFiscalYear) {
    defaultFiscalYear = currentFiscalYear;
  }
  if (!initialized) {
    filters.fiscalYear = defaultFiscalYear;
    initialized = true;
  }
  return cloneFilters();
}

export function getSharedFilters() {
  return cloneFilters();
}

export function setSharedFilter(key, value) {
  if (!(key in filters)) {
    return cloneFilters();
  }
  if (MULTI_KEYS.includes(key)) {
    filters[key] = Array.isArray(value) ? [...value] : [];
  } else if (key === 'search') {
    filters.search = String(value ?? '');
  } else if (key === 'fiscalYear') {
    filters.fiscalYear = value || defaultFiscalYear;
  }
  version += 1;
  return cloneFilters();
}

export function resetSharedFilters(currentFiscalYear) {
  if (currentFiscalYear) {
    defaultFiscalYear = currentFiscalYear;
  }
  filters = {
    search: '',
    fiscalYear: defaultFiscalYear,
    sbu: [],
    technology: [],
    chargingType: [],
    clientEngagementId: [],
    status: [],
    ragHealth: [],
  };
  initialized = true;
  version += 1;
  return cloneFilters();
}

export function isSharedFiltersDefault(currentFiscalYear) {
  const defFy = currentFiscalYear || defaultFiscalYear;
  return (
    !filters.search.trim() &&
    filters.fiscalYear === defFy &&
    MULTI_KEYS.every((k) => filters[k].length === 0)
  );
}

export function getFilterVersion() {
  return version;
}
