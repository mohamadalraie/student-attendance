export function getConfiguredTimezone(): string {
  return (process.env.APP_TIMEZONE || 'UTC+3').trim();
}

/**
 * Parses fixed UTC offset strings like "UTC+3", "UTC-05:00", "+03:00", "UTC"
 * into offset minutes, or returns null for IANA timezone names.
 */
function parseFixedOffsetMinutes(tz: string): number | null {
  const upper = tz.toUpperCase();
  if (upper === 'UTC' || upper === 'GMT') {
    return 0;
  }

  const match = upper.match(/^(?:UTC|GMT)?([+-])(\d{1,2})(?::?(\d{2}))?$/);
  if (!match) {
    return null;
  }

  const sign = match[1] === '-' ? -1 : 1;
  const hours = parseInt(match[2], 10);
  const minutes = match[3] ? parseInt(match[3], 10) : 0;

  if (hours > 14 || minutes > 59) {
    return null;
  }

  return sign * (hours * 60 + minutes);
}

/**
 * Returns the current date formatted as YYYY-MM-DD in the configured school timezone.
 */
export function getTodayDateString(now: Date = new Date()): string {
  const tz = getConfiguredTimezone();
  const fixedMinutes = parseFixedOffsetMinutes(tz);

  if (fixedMinutes !== null) {
    const shifted = new Date(now.getTime() + fixedMinutes * 60_000);
    const year = shifted.getUTCFullYear();
    const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const day = String(shifted.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback to UTC+3 if an invalid IANA string was supplied
  }

  const fallback = new Date(now.getTime() + 180 * 60_000);
  return fallback.toISOString().slice(0, 10);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatDateString(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Counts how many days in `year` are strictly before `today` (i.e. completed days).
 * For past years, returns 365/366. For future years, returns 0.
 */
export function getCompletedDaysInYear(year: number, today: string): number {
  const todayYear = parseInt(today.slice(0, 4), 10);
  if (year < todayYear) {
    return isLeapYear(year) ? 366 : 365;
  }
  if (year > todayYear) {
    return 0;
  }

  const [ty, tm, td] = today.split('-').map(Number);
  const startUtc = Date.UTC(ty, 0, 1);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.round((todayUtc - startUtc) / 86_400_000));
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes each student's consecutive daily attendance streak up to `today`.
 * If a student has not been marked present yet `today`, a streak ending yesterday
 * is still preserved so it isn't lost before today's check-in.
 */
export function computeCurrentStreaks(
  records: Array<{ studentId: number; date: string }>,
  today: string,
): Map<number, number> {
  const datesByStudent = new Map<number, Set<string>>();
  for (const rec of records) {
    if (rec.date > today) continue;
    let set = datesByStudent.get(rec.studentId);
    if (!set) {
      set = new Set<string>();
      datesByStudent.set(rec.studentId, set);
    }
    set.add(rec.date);
  }

  const yesterday = shiftDateString(today, -1);
  const streaks = new Map<number, number>();

  for (const [studentId, dateSet] of datesByStudent.entries()) {
    let cursor = dateSet.has(today) ? today : yesterday;
    if (!dateSet.has(cursor)) {
      streaks.set(studentId, 0);
      continue;
    }

    let streak = 0;
    while (dateSet.has(cursor)) {
      streak += 1;
      cursor = shiftDateString(cursor, -1);
    }
    streaks.set(studentId, streak);
  }

  return streaks;
}

