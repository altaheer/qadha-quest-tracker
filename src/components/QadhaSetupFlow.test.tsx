import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { QadhaSetupFlow } from './QadhaSetupFlow';

afterEach(() => vi.useRealTimers());

it('accepts yesterday and local today but rejects tomorrow in the habit-date step', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 18, 0, 15));
  render(<QadhaSetupFlow onApply={() => {}} />);
  const [month, year] = screen.getAllByRole('combobox');
  fireEvent.change(month, { target: { value: '0' } });
  fireEvent.change(year, { target: { value: '2018' } });
  fireEvent.click(screen.getByRole('button', { name: /next/i }));
  fireEvent.click(await screen.findByRole('button', { name: /yes/i }));
  const input = (await screen.findByLabelText(/when.*start/i)) as HTMLInputElement;
  expect(input.max).toBe('2026-12-18');
  const next = screen.getByRole('button', { name: /next/i });
  for (const date of ['2026-12-17', '2026-12-18']) {
    fireEvent.change(input, { target: { value: date } });
    expect(input.value).toBe(date);
    expect(next).not.toBeDisabled();
  }
  fireEvent.change(input, { target: { value: '2026-12-19' } });
  await waitFor(() => expect(next).toBeDisabled());
});
