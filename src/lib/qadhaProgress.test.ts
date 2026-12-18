import { beforeEach, describe, expect, it } from 'vitest';
import { readProgress, recordProgress, todayKey } from './qadhaProgress';
import { createBackup, restoreBackup } from './backup';
import { readQadhaCounts, readQadhaGoal } from './qadhaCounts';

beforeEach(() => localStorage.clear());

describe('qadha progress and data', () => {
  it('uses the calendar day shown by the device', () => {
    expect(todayKey(new Date(2026, 11, 18, 0, 5))).toBe('2026-12-18');
  });

  it('records and undoes only selected days, including after reload', () => {
    recordProgress('2026-12-17', 1);
    recordProgress('2026-12-18', 1);
    expect(readProgress()).toEqual({ '2026-12-17': 1, '2026-12-18': 1 });
    recordProgress('2026-12-18', -1);
    recordProgress('2026-12-18', -1);
    expect(readProgress()).toEqual({ '2026-12-17': 1 });
  });

  it("preserves today's progress with export and restore", () => {
    recordProgress('2026-12-18', 1);
    const exported = JSON.stringify(createBackup());
    localStorage.clear();
    expect(restoreBackup(exported).status).toBe('restored');
    expect(readProgress()).toEqual({ '2026-12-18': 1 });
  });

  it('rejects invalid counts without wiping current data', () => {
    localStorage.setItem('qadha-prayer-counts', '{"fajr":40}');
    const file = (counts: string, version: number) => JSON.stringify({
      app: 'qadha-tracker', version,
      entries: { 'qadha-prayer-counts': counts },
    });
    expect(restoreBackup(file('{"fajr":-1}', 2))).toEqual({ status: 'invalid' });
    expect(restoreBackup(file('{"fajr":0}', 9))).toEqual({ status: 'invalid' });
    expect(restoreBackup(file('not-json', 2))).toEqual({ status: 'invalid' });
    expect(localStorage.getItem('qadha-prayer-counts')).toBe('{"fajr":40}');
  });

  it('normalizes missing legacy counts and invalid goals', () => {
    expect(readQadhaCounts('{"fajr":7}')).toEqual({ fajr: 7, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 });
    expect(Object.values(readQadhaCounts('{broken'))).toEqual([0, 0, 0, 0, 0]);
    expect(readQadhaGoal('0')).toBe(5);
    expect(readQadhaGoal('100')).toBe(100);
  });
});
