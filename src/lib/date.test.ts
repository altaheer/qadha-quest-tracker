import { expect, it } from 'vitest';
import { getDateString } from './date';
it('keeps the selected local calendar day around midnight', () => {
  expect(getDateString(new Date(2026, 11, 18, 0, 5))).toBe('2026-12-18');
  expect(getDateString(new Date(2026, 5, 1, 23, 55))).toBe('2026-06-01');
});
