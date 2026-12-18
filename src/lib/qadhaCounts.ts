import type { PrayerCounts } from '@/types';

export const EMPTY_QADHA_COUNTS: PrayerCounts = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };
export const QADHA_COUNT_LIMIT = 1_000_000;
export const QADHA_PRAYERS = Object.keys(EMPTY_QADHA_COUNTS) as (keyof PrayerCounts)[];

export function readQadhaCounts(raw: string | null): PrayerCounts {
  try {
    const stored = JSON.parse(raw ?? '{}') as Partial<PrayerCounts> | null;
    const counts = { ...EMPTY_QADHA_COUNTS };
    for (const prayer of QADHA_PRAYERS) {
      const n = stored?.[prayer];
      if (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) counts[prayer] = Math.min(n, QADHA_COUNT_LIMIT);
    }
    return counts;
  } catch {
    return { ...EMPTY_QADHA_COUNTS };
  }
}

export function readQadhaGoal(raw: string | null): number {
  const n = raw === null ? 5 : Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 5;
}
