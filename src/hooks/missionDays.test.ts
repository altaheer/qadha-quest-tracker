import { afterEach, expect, it, vi } from 'vitest';
import { computeProgress, type Mission } from './useMissions';

afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

it('keeps a zero-miss mission alive until its first day has ended', () => {
  const mission: Mission = { id:'test', actionType:'prayer', actionId:'fajr', days:30, missesAllowed:0, startDate:'2026-03-29', status:'active' };
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026,2,29,23,59));
  expect(computeProgress(mission)).toMatchObject({ derivedStatus:'active', missesUsed:0 });
  vi.setSystemTime(new Date(2026,2,30,0,1));
  expect(computeProgress(mission)).toMatchObject({ derivedStatus:'ended', missesUsed:1 });
});
