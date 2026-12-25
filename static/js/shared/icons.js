// Crisp Fluent-style inline SVG icons matching docs/modules/projects/CR-001-design.md

const svg = (paths, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${paths}</svg>`;

export const Icons = {
  menu: () => svg('<path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>', 20),
  projects: (size = 20) => svg('<rect x="3" y="3" width="6" height="6" rx="1.4" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.4" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.4" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.4" stroke="currentColor" stroke-width="1.5"/>', size),
  gantt: (size = 20) => svg('<rect x="3" y="4" width="7" height="3" rx="1" fill="currentColor"/><rect x="6" y="8.5" width="9" height="3" rx="1" fill="currentColor"/><rect x="10" y="13" width="7" height="3" rx="1" fill="currentColor"/>', size),
  shield: () => svg('<path d="M10 2.5L4 5v4.5c0 3.7 2.6 6.8 6 8 3.4-1.2 6-4.3 6-8V5l-6-2.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="10" cy="9.5" r="1.5" fill="currentColor"/>', 16),
  eye: () => svg('<path d="M2.5 10s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5z" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2.2" stroke="currentColor" stroke-width="1.5"/>', 16),
  search: () => svg('<circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.6"/><path d="M13.2 13.2L17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>', 16),
  dismiss: () => svg('<path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>', 16),
  add: () => svg('<path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>', 16),
  upload: (size = 16) => svg('<path d="M10 13V4m0 0L6.5 7.5M10 4l3.5 3.5M4 15.5h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>', size),
  download: () => svg('<path d="M10 4v9m0 0l-3.5-3.5M10 13l3.5-3.5M4 15.5h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  chevronDown: () => svg('<path d="M5.5 7.5L10 12l4.5-4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  chevronLeft: () => svg('<path d="M12.5 5.5L8 10l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  chevronRight: () => svg('<path d="M7.5 5.5L12 10l-4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  chevronUp: () => svg('<path d="M5.5 12.5L10 8l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  group: () => svg('<path d="M3 5h14M6 10h11M6 15h11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>', 16),
  reset: () => svg('<path d="M4.5 10a5.5 5.5 0 1 0 1.4-3.7L4 8m0-3.5V8h3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  edit: () => svg('<path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>', 16),
  delete: () => svg('<path d="M4.5 6h11M8 6V4h4v2m-5.5 0v9.5a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>', 16),
  docTable: () => svg('<path d="M5 3h7l3 3v11H5V3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.5 9.5h5M7.5 12.5h5M10 9.5v5" stroke="currentColor" stroke-width="1.3"/>', 20),
  docError: () => svg('<path d="M5 3h7l3 3v11H5V3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 9.5l4 4m0-4l-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>', 20),
  info: () => svg('<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M10 9v4.5M10 6.8v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>', 16),
  warning: () => svg('<path d="M10 3.2L2.8 16h14.4L10 3.2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 8v4M10 14v.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>', 18),
  error: () => svg('<circle cx="10" cy="10" r="7.5" fill="currentColor"/><path d="M7.5 7.5l5 5m0-5l-5 5" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>', 16),
  calendar: (size = 18) => svg('<rect x="3" y="4.5" width="14" height="12.5" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M3 8.5h14M7 2.8v3M13 2.8v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>', size),
  badgeCheck: () => svg('<path d="M5.5 10.2l3 3 6-6.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>', 14),
  badgeWarn: () => svg('<path d="M10 5.5v5.5M10 14v.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>', 14),
  badgeInfo: () => svg('<path d="M10 8.8v5.7M10 5.5v.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>', 14),
  badgeError: () => svg('<path d="M6.5 6.5l7 7m0-7l-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', 14),
  users: (size = 20) => svg('<circle cx="8" cy="7" r="2.6" stroke="currentColor" stroke-width="1.5"/><path d="M3.2 15.5c.6-2.4 2.4-3.7 4.8-3.7s4.2 1.3 4.8 3.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="13.8" cy="7.8" r="2" stroke="currentColor" stroke-width="1.4"/><path d="M13.5 11.8c1.7.2 3 1.2 3.5 3.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>', size),
  history: (size = 16) => svg('<path d="M4.2 10a5.8 5.8 0 1 0 1.5-3.9L4 7.8m0-3.3v3.3h3.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 6.8V10l2.2 1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>', size),
};
