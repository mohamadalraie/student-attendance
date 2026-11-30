export const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export const ARABIC_WEEKDAYS = [
  'السبت',
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

export const ARABIC_WEEKDAYS_SHORT = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

function normalizeSingleChar(ch: string): string {
  if (/[\u064B-\u065F\u0670\u0640\u200B-\u200F\uFEFF]/.test(ch)) {
    return '';
  }
  return ch
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export function normalizeArabic(text: string): string {
  let out = '';
  for (const ch of text) {
    out += normalizeSingleChar(ch);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function matchesArabicQuery(name: string, query: string): boolean {
  const normalizedQuery = normalizeArabic(query);
  if (!normalizedQuery) return true;

  const normalizedName = normalizeArabic(name);
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return tokens.every((token) => normalizedName.includes(token));
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export function getHighlightSegments(
  name: string,
  query: string,
): HighlightSegment[] {
  const normalizedQuery = normalizeArabic(query);
  if (!normalizedQuery) {
    return [{ text: name, highlighted: false }];
  }

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) {
    return [{ text: name, highlighted: false }];
  }

  // Build parallel normalized string + map each normalized char back to original index range
  let normStr = '';
  const origRanges: Array<[number, number]> = [];
  for (let i = 0; i < name.length; i += 1) {
    const mapped = normalizeSingleChar(name[i]);
    if (!mapped) {
      if (origRanges.length > 0) {
        origRanges[origRanges.length - 1][1] = i + 1;
      }
      continue;
    }
    for (const mCh of mapped) {
      normStr += mCh;
      origRanges.push([i, i + 1]);
    }
  }

  const intervals: Array<[number, number]> = [];
  for (const token of tokens) {
    let startIdx = 0;
    while (startIdx < normStr.length) {
      const found = normStr.indexOf(token, startIdx);
      if (found === -1) break;
      const origStart = origRanges[found][0];
      const origEnd = origRanges[found + token.length - 1][1];
      intervals.push([origStart, origEnd]);
      startIdx = found + token.length;
    }
  }

  if (intervals.length === 0) {
    return [{ text: name, highlighted: false }];
  }

  intervals.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [intervals[0]];
  for (let i = 1; i < intervals.length; i += 1) {
    const last = merged[merged.length - 1];
    if (intervals[i][0] <= last[1]) {
      last[1] = Math.max(last[1], intervals[i][1]);
    } else {
      merged.push(intervals[i]);
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: name.slice(cursor, start), highlighted: false });
    }
    segments.push({ text: name.slice(start, end), highlighted: true });
    cursor = end;
  }
  if (cursor < name.length) {
    segments.push({ text: name.slice(cursor), highlighted: false });
  }

  return segments;
}

export function formatArabicDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdayNames = [
    'الأحد',
    'الإثنين',
    'الثلاثاء',
    'الأربعاء',
    'الخميس',
    'الجمعة',
    'السبت',
  ];
  const weekday = weekdayNames[dt.getUTCDay()];
  const monthName = ARABIC_MONTHS[m - 1] || '';
  return `${weekday}، ${d} ${monthName} ${y}`;
}

export function formatTimeInTimezone(
  isoString: string | null,
  timezone: string,
): string {
  if (!isoString) return '';
  const date = new Date(isoString);

  const offsetMatch = timezone
    .trim()
    .toUpperCase()
    .match(/^(?:UTC|GMT)?([+-])(\d{1,2})(?::?(\d{2}))?$/);

  let hours24: number;
  let minutes: number;

  if (offsetMatch) {
    const sign = offsetMatch[1] === '-' ? -1 : 1;
    const offH = parseInt(offsetMatch[2], 10);
    const offM = offsetMatch[3] ? parseInt(offsetMatch[3], 10) : 0;
    const shifted = new Date(
      date.getTime() + sign * (offH * 60 + offM) * 60_000,
    );
    hours24 = shifted.getUTCHours();
    minutes = shifted.getUTCMinutes();
  } else if (timezone.trim().toUpperCase() === 'UTC') {
    hours24 = date.getUTCHours();
    minutes = date.getUTCMinutes();
  } else {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(date);
      hours24 = parseInt(
        parts.find((p) => p.type === 'hour')?.value ?? '0',
        10,
      );
      minutes = parseInt(
        parts.find((p) => p.type === 'minute')?.value ?? '0',
        10,
      );
    } catch {
      hours24 = date.getHours();
      minutes = date.getMinutes();
    }
  }

  const period = hours24 >= 12 ? 'م' : 'ص';
  const h12 = hours24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

/**
 * Returns leading empty cells (0..6) for a Saturday-first Arabic calendar grid.
 */
export function getSaturdayFirstOffset(year: number, month: number): number {
  const jsDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return (jsDay + 1) % 7;
}

export function getDaysInMonthLocal(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

