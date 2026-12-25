// UTC-safe October 1 - September 30 Fiscal Year Calendar & Gantt Scale Math

const MS_PER_DAY = 86_400_000;
const FY_MONTH_LABELS = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
const CALENDAR_MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseUtcDate(isoStr) {
  const [y, m, d] = isoStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function todayIsoUtc() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFiscalYearNumber(isoStr) {
  const [y, m] = isoStr.split('-').map(Number);
  return m >= 10 ? y + 1 : y;
}

export function formatFyLabel(fyYear) {
  return `FY${String(fyYear).slice(-2)}`;
}

export function parseFyLabel(fyLabel) {
  const digits = fyLabel.replace(/^FY/i, '');
  return digits.length === 2 ? 2000 + Number(digits) : Number(digits);
}

export function getFyBounds(fyYear) {
  const startIso = `${fyYear - 1}-10-01`;
  const endIso = `${fyYear}-09-30`;
  return {
    startIso,
    endIso,
    startMs: parseUtcDate(startIso),
    endMs: parseUtcDate(endIso) + MS_PER_DAY, // exclusive end for exact width math
  };
}

export function buildDynamicFyOptions(currentFyLabel, projects = []) {
  const currentNum = parseFyLabel(currentFyLabel);
  const fySet = new Set();
  for (let y = currentNum - 2; y <= currentNum + 2; y++) {
    fySet.add(y);
  }
  for (const p of projects) {
    if (p.plannedStartDate) fySet.add(getFiscalYearNumber(p.plannedStartDate));
    if (p.plannedEndDate) fySet.add(getFiscalYearNumber(p.plannedEndDate));
  }
  return Array.from(fySet)
    .sort((a, b) => a - b)
    .map((y) => ({
      value: formatFyLabel(y),
      fyYear: y,
      label: `${formatFyLabel(y)} (Oct ${y - 1}–Sep ${y})`,
    }));
}

/**
 * Builds the synchronized Gantt timeline scale for Month, Quarter, or Fiscal Year zoom.
 */
export function buildTimelineScale(fiscalYearFilter, zoom, currentFyLabel, projects = []) {
  const fyOptions = buildDynamicFyOptions(currentFyLabel, projects);
  let fyYears;
  if (zoom === 'year' || fiscalYearFilter === 'ALL') {
    fyYears = fyOptions.map((o) => o.fyYear);
  } else {
    fyYears = [parseFyLabel(fiscalYearFilter)];
  }

  const startMs = getFyBounds(fyYears[0]).startMs;
  const endMs = getFyBounds(fyYears[fyYears.length - 1]).endMs;
  const tier1 = [];
  const tier2 = [];
  const gridLines = [];

  let cursorX = 0;

  if (zoom === 'day') {
    const dayW = 32;
    for (const fy of fyYears) {
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const calYear = mIdx < 3 ? fy - 1 : fy;
        const calMonth = (mIdx + 9) % 12;
        const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
        const isFyStart = mIdx === 0;
        tier1.push({
          label: `${FY_MONTH_LABELS[mIdx]} ${calYear}`,
          width: daysInMonth * dayW,
          isFyBoundary: isFyStart,
        });
        gridLines.push({ x: cursorX, isFyBoundary: isFyStart });
        for (let d = 1; d <= daysInMonth; d++) {
          const dow = new Date(Date.UTC(calYear, calMonth, d)).getUTCDay();
          tier2.push({
            label: String(d),
            width: dayW,
            isFyBoundary: isFyStart && d === 1,
            isWeekend: dow === 0 || dow === 6,
          });
        }
        cursorX += daysInMonth * dayW;
      }
    }
  } else if (zoom === 'week') {
    const pxPerDay = 10;
    for (const fy of fyYears) {
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const calYear = mIdx < 3 ? fy - 1 : fy;
        const calMonth = (mIdx + 9) % 12;
        const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
        tier1.push({
          label: `${FY_MONTH_LABELS[mIdx]} ${calYear}`,
          width: daysInMonth * pxPerDay,
          isFyBoundary: mIdx === 0,
        });
      }
    }
    let dayMs = startMs;
    while (dayMs < endMs) {
      const nextMs = Math.min(dayMs + 7 * MS_PER_DAY, endMs);
      const spanDays = (nextMs - dayMs) / MS_PER_DAY;
      const w = spanDays * pxPerDay;
      const dt = new Date(dayMs);
      const isBoundary = dt.getUTCMonth() === 9 && dt.getUTCDate() === 1;
      tier2.push({
        label: `${CALENDAR_MONTH_LABELS[dt.getUTCMonth()]} ${dt.getUTCDate()}`,
        width: w,
        isFyBoundary: isBoundary,
      });
      gridLines.push({ x: cursorX, isFyBoundary: isBoundary });
      cursorX += w;
      dayMs = nextMs;
    }
  } else if (zoom === 'month') {
    const colW = 84;
    for (const fy of fyYears) {
      for (let q = 0; q < 4; q++) {
        const qNames = ['Q1 (Oct–Dec)', 'Q2 (Jan–Mar)', 'Q3 (Apr–Jun)', 'Q4 (Jul–Sep)'];
        tier1.push({
          label: `${formatFyLabel(fy)} · ${qNames[q]}`,
          width: colW * 3,
          isFyBoundary: q === 0,
        });
        for (let m = 0; m < 3; m++) {
          const mIdx = q * 3 + m;
          const isBoundary = mIdx === 0;
          tier2.push({
            label: FY_MONTH_LABELS[mIdx],
            width: colW,
            isFyBoundary: isBoundary,
          });
          gridLines.push({ x: cursorX, isFyBoundary: isBoundary });
          cursorX += colW;
        }
      }
    }
  } else if (zoom === 'quarter') {
    const colW = 180;
    const qLabels = ['Q1 (Oct–Dec)', 'Q2 (Jan–Mar)', 'Q3 (Apr–Jun)', 'Q4 (Jul–Sep)'];
    for (const fy of fyYears) {
      tier1.push({
        label: `${formatFyLabel(fy)} (Oct ${fy - 1} – Sep ${fy})`,
        width: colW * 4,
        isFyBoundary: true,
      });
      for (let q = 0; q < 4; q++) {
        const isBoundary = q === 0;
        tier2.push({
          label: qLabels[q],
          width: colW,
          isFyBoundary: isBoundary,
        });
        gridLines.push({ x: cursorX, isFyBoundary: isBoundary });
        cursorX += colW;
      }
    }
  } else {
    // Fiscal Year zoom
    const colW = 240;
    tier1.push({
      label: 'Multi-Year Portfolio (Oct 1 – Sep 30 Fiscal Years)',
      width: colW * fyYears.length,
      isFyBoundary: false,
    });
    for (const fy of fyYears) {
      tier2.push({
        label: `${formatFyLabel(fy)} (Oct ${fy - 1}–Sep ${fy})`,
        width: colW,
        isFyBoundary: true,
      });
      gridLines.push({ x: cursorX, isFyBoundary: true });
      cursorX += colW;
    }
  }

  const totalWidth = cursorX;
  const totalSpanMs = Math.max(endMs - startMs, MS_PER_DAY);

  const dateToX = (isoStr, inclusiveEnd = false) => {
    const ms = parseUtcDate(isoStr) + (inclusiveEnd ? MS_PER_DAY : 0);
    return ((ms - startMs) / totalSpanMs) * totalWidth;
  };

  const computeBarGeometry = (startIso, endIso) => {
    if (!startIso || !endIso) return null;
    const rawLeft = dateToX(startIso, false);
    const rawRight = dateToX(endIso, true);
    if (rawRight <= 0 || rawLeft >= totalWidth) return null;

    const clippedLeft = rawLeft < 0;
    const clippedRight = rawRight > totalWidth;
    const left = Math.max(0, rawLeft);
    const right = Math.min(totalWidth, rawRight);
    const width = Math.max(right - left, 6);
    return { left, width, clippedLeft, clippedRight };
  };

  const todayIso = todayIsoUtc();
  const todayRawX = dateToX(todayIso, false);
  const todayX = todayRawX >= 0 && todayRawX <= totalWidth ? todayRawX : null;

  return {
    zoom,
    totalWidth,
    tier1,
    tier2,
    gridLines,
    dateToX,
    computeBarGeometry,
    todayX,
    todayIso,
  };
}
