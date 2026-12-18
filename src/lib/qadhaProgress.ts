import { getDateString } from './date';

export const QADHA_PROGRESS_KEY = 'qadha-completed-by-day';

export const todayKey = (date = new Date()): string => getDateString(date);

export function readProgress(): Record<string, number> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(QADHA_PROGRESS_KEY) ?? '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([date, n]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isSafeInteger(n) && n > 0));
  } catch {
    return {};
  }
}

export function recordProgress(day: string, delta: 1 | -1): Record<string, number> {
  const progress = readProgress();
  const value = (progress[day] ?? 0) + delta;
  if (value > 0) progress[day] = value;
  else delete progress[day];
  localStorage.setItem(QADHA_PROGRESS_KEY, JSON.stringify(progress));
  return progress;
}
