import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { setLanguage } from './lib/i18n';
import { setShowPoints } from './hooks/useUserPrefs';
import { readProgress, todayKey } from './lib/qadhaProgress';

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  localStorage.clear();
  setShowPoints(false);
  setLanguage('en');
  history.replaceState({}, '', '/qadha');
  localStorage.setItem('onboarding-complete', '1');
  vi.stubGlobal('ResizeObserver', Observer);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('first release user journeys', () => {
  it('records a prayer, celebrates the goal, undoes it and retains progress after relaunch', async () => {
    localStorage.setItem('qadha-prayer-counts', '{"fajr":1}');
    localStorage.setItem('qadha-daily-goal', '1');
    const first = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mark Fajr as made up' }));
    await screen.findByText('All qadha prayers made up, mashaAllah.');
    expect(screen.getByText('Daily goal reached, mashaAllah.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark Fajr as made up' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.getByText('0 of 1 made up')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Mark Fajr as made up' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Mark Fajr as made up' }));
    await screen.findByText('All qadha prayers made up, mashaAllah.');
    first.unmount();
    render(<App />);
    expect(await screen.findByText('1 of 1 made up')).toBeInTheDocument();
    expect(readProgress()[todayKey()]).toBe(1);
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('adds a missed prayer without awarding progress', async () => {
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Mark Fajr as made up' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Add one to Fajr' }));
    expect(await screen.findByText('0 of 5 made up')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark Fajr as made up' })).toBeEnabled();
    expect(readProgress()[todayKey()]).toBeUndefined();
  });

  it('does not import a backup if the user declines replacement', async () => {
    history.replaceState({}, '', '/settings');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { container } = render(<App />);
    await screen.findByRole('heading', { name: 'Settings' });
    const picker = container.querySelector<HTMLInputElement>('input[type=file]');
    expect(picker).not.toBeNull();
    localStorage.setItem('qadha-prayer-counts', '{"fajr":17}');
    const file = new File([JSON.stringify({ app: 'qadha-tracker', version: 2, entries: {'qadha-prayer-counts': '{"fajr":1}'} })], 'backup.json');
    fireEvent.change(picker!, { target: { files: [file] } });
    await waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    expect(localStorage.getItem('qadha-prayer-counts')).toBe('{"fajr":17}');
  });

  it('moves a missed daily prayer to qadha once and removes it when corrected', async () => {
    history.replaceState({}, '', '/prayers');
    localStorage.setItem('prayer-history', JSON.stringify({ [todayKey()]: { prayers: { dhuhr: { status: 'pending' } } } }));
    render(<App />);
    const fajr = within(await screen.findByRole('group', { name: 'Fajr' }));
    fireEvent.click(fajr.getByRole('button', { name: 'Missed' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('qadha-prayer-counts') ?? '{}').fajr).toBe(1));
    fireEvent.click(fajr.getByRole('button', { name: 'On Time' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('qadha-prayer-counts') ?? '{}').fajr).toBe(0));
    expect(fajr.getByRole('button', { name: 'On Time' })).toHaveAttribute('aria-pressed', 'true');
  });

  it("keeps existing prayer counts when onboarding is replayed and skipped", async () => {
    localStorage.removeItem('onboarding-complete');
    localStorage.setItem('qadha-prayer-counts', '{"fajr":17}');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'I already know my numbers' }));
    expect(await screen.findByLabelText('Fajr', { selector: 'input' })).toHaveValue(17);
    fireEvent.click(screen.getByRole('button', { name: "I don't know yet" }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue without points' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Easy/ }));
    await waitFor(() => expect(localStorage.getItem('onboarding-complete')).toBe('1'));
    expect(JSON.parse(localStorage.getItem('qadha-prayer-counts') ?? '{}').fajr).toBe(17);
    const guide = await screen.findByRole('dialog', { name: 'Practise before you start' });
    fireEvent.click(within(guide).getByRole('button', { name: 'Skip guide' }));
    expect(screen.queryByRole('dialog', { name: 'Practise before you start' })).not.toBeInTheDocument();
    expect(localStorage.getItem('practice-guide-offered')).toBe('1');
  });

  it('backs out of the first estimate screen and preserves entries and opt-in choice while revisiting onboarding', async () => {
    localStorage.removeItem('onboarding-complete');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('button', { name: 'Back' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Roughly when did you reach puberty?');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(screen.queryByText('Roughly when did you reach puberty?')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'I already know my numbers' }));
    fireEvent.change(await screen.findByLabelText('Fajr', { selector: 'input' }), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Would you like points and badges?');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Use points and badges' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByLabelText('Fajr', { selector: 'input' })).toHaveValue(12);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('button', { name: 'Use points and badges' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Easy/ }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('app-prefs') ?? '{}').showPoints).toBe(true));
    expect(JSON.parse(localStorage.getItem('qadha-prayer-counts') ?? '{}').fajr).toBe(12);
    const guide = await screen.findByRole('dialog', { name: 'Practise before you start' });
    fireEvent.click(within(guide).getByRole('button', { name: 'Start practice' }));
    expect(within(guide).getByRole('heading', { name: 'Try marking a prayer' })).toHaveFocus();
    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }));
    expect(within(guide).getByText(/Points are for motivation/)).toBeInTheDocument();
  }, 10000);

  it('opens the guide from Settings without restarting onboarding or changing records', async () => {
    history.replaceState({}, '', '/settings');
    localStorage.setItem('qadha-prayer-counts', '{"fajr":17}');
    const view = render(<App />);
    const replay = await screen.findByRole('button', { name: 'Practise with the quick guide' });
    expect(screen.queryByRole('dialog', { name: 'Practise before you start' })).not.toBeInTheDocument();
    const counts = localStorage.getItem('qadha-prayer-counts');
    const beforeProgress = JSON.stringify(readProgress());
    replay.focus();
    fireEvent.click(replay);
    const guide = await screen.findByRole('dialog', { name: 'Practise before you start' });
    const practice = () => fireEvent.click(within(guide).getByRole('button', { name: 'Start practice' }));
    practice();
    expect(within(guide).getByRole('status')).toHaveTextContent('Left to make up: 2');
    fireEvent.click(within(guide).getByRole('button', { name: 'Mark as made up' }));
    expect(within(guide).getByRole('status')).toHaveTextContent('Left to make up: 1');
    fireEvent.click(within(guide).getByRole('button', { name: 'Undo' }));
    expect(within(guide).getByRole('status')).toHaveTextContent('Left to make up: 2');
    fireEvent.click(within(guide).getByRole('button', { name: 'Back' }));
    practice();
    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }));
    expect(within(guide).queryByText(/Points are for motivation/)).not.toBeInTheDocument();
    fireEvent.click(within(guide).getByRole('button', { name: 'Close guide' }));
    await waitFor(() => expect(replay).toHaveFocus());
    expect(localStorage.getItem('onboarding-complete')).toBe('1');
    expect(localStorage.getItem('qadha-prayer-counts')).toBe(counts);
    expect(JSON.stringify(readProgress())).toBe(beforeProgress);
    view.unmount();
    render(<App />);
    await screen.findByRole('button', { name: 'Practise with the quick guide' });
    expect(screen.queryByRole('dialog', { name: 'Practise before you start' })).not.toBeInTheDocument();
  });

  it('persists the settings switch without touching a prayer record', async () => {
    history.replaceState({}, '', '/settings');
    const historyRecord = JSON.stringify({ [todayKey()]: { prayers: { fajr: { status: 'ontime' } } } });
    localStorage.setItem('prayer-history', historyRecord);
    render(<App />);
    const toggle = await screen.findByRole('switch', { name: 'Points and badges' });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(JSON.parse(localStorage.getItem('app-prefs') ?? '{}').showPoints).toBe(true);
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(JSON.parse(localStorage.getItem('app-prefs') ?? '{}').showPoints).toBe(false);
    expect(localStorage.getItem('prayer-history')).toBe(historyRecord);
  });

  it('hides game points but still shows the recorded prayer when points are off', async () => {
    history.replaceState({}, '', '/prayers');
    localStorage.setItem('prayer-history', JSON.stringify({ [todayKey()]: { prayers: { fajr: { status: 'ontime' } } } }));
    const first = render(<App />);
    const fajr = within(await screen.findByRole('group', { name: 'Fajr' }));
    expect(fajr.getByRole('button', { name: 'On Time' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/^\+\d/)).not.toBeInTheDocument();
    first.unmount();
    setShowPoints(true);
    render(<App />);
    const group = await screen.findByRole('group', { name: 'Fajr' });
    expect(within(group.closest<HTMLElement>('.surface')!).getByText('+15')).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: 'On Time' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows Arabic completion controls and the correct reading direction', async () => {
    setLanguage('ar');
    localStorage.setItem('qadha-prayer-counts','{"fajr":1}');
    render(<App />);
    expect(await screen.findAllByRole('button', { name: /سجّل قضاء صلاة/ })).toHaveLength(5);
    expect(document.documentElement.dir).toBe('rtl');
  });
});

it('keeps undo available across tab changes within the session', async () => {
  localStorage.setItem('qadha-prayer-counts', '{"fajr":3}');
  render(<App />);
  fireEvent.click(await screen.findByRole('button', {name:'Mark Fajr as made up'}));
  await screen.findByRole('button',{name:'Undo'});
  const nav = document.querySelector('nav.fixed')!;
  fireEvent.click(nav.querySelector('a[href="/"]')!);
  await waitFor(() => expect(screen.queryByRole('button',{name:'Undo'})).toBeNull(), { timeout: 2500 });
  fireEvent.click(nav.querySelector('a[href="/qadha"]')!);
  fireEvent.click(await screen.findByRole('button',{name:'Undo'}, {timeout: 2500}));
  expect(JSON.parse(localStorage.getItem('qadha-prayer-counts')!).fajr).toBe(3);
  expect(readProgress()[todayKey()]).toBeUndefined();
});

it('does not celebrate five missed prayers even with no active habits', async () => {
  const { habitCategories } = await import('./hooks/useHabitsTracking');
  localStorage.setItem('habits-paused', JSON.stringify(habitCategories.flatMap(c => c.habits.map(h => h.id))));
  history.replaceState({}, '', '/');
  const prayers = Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map(p => [p,{status:'missed'}]));
  localStorage.setItem('prayer-history', JSON.stringify({ [todayKey()]: { prayers } }));
  render(<App />);
  await screen.findByText(/Fajr · Missed/);
  expect(screen.queryByText(/The day is complete/)).toBeNull();
});

it('keeps history when the second confirmation is declined', async () => {
  history.replaceState({}, '', '/settings');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true).mockReturnValue(false);
  const old = JSON.stringify({ [todayKey()]: { prayers: { fajr: { status: 'late' } } } });
  localStorage.setItem('prayer-history', old);
  const { container } = render(<App />);
  await screen.findByRole('heading', { name: 'Settings' });
  const file = new File([JSON.stringify({app:'qadha-tracker',version:2,entries:{'prayer-history':'{}'}})], 'backup.json');
  fireEvent.change(container.querySelector('input[type=file]')!, {target:{files:[file]}});
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
  expect(localStorage.getItem('prayer-history')).toBe(old);
});

it('keeps the app behind onboarding unmounted and preserves settings on quick start', async () => {
  localStorage.removeItem('onboarding-complete');
  localStorage.setItem('habits-level','hard');
  localStorage.setItem('qadha-prayer-counts','{"fajr":14}');
  render(<App />);
  expect(document.querySelector('main')).toBeNull();
  fireEvent.click(await screen.findByRole('button',{name:'Start now, set up later'}));
  await screen.findByRole('dialog',{name:'Practise before you start'});
  expect(localStorage.getItem('habits-level')).toBe('hard');
  expect(localStorage.getItem('qadha-prayer-counts')).toBe('{"fajr":14}');
});

it('does not overlay the qadha controls with quick actions', async () => {
  render(<App />);
  await screen.findByRole('button',{name:'Edit count · Fajr, 0'});
  expect(document.querySelector('button.quick-action-position, .quick-action-position')).toBeNull();
});

it('allows cancelling the unencrypted export before creating a download', async () => {
  history.replaceState({}, '', '/settings');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const click = vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(() => {});
  render(<App />);
  fireEvent.click(await screen.findByRole('button',{name:'Export data'}));
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('unencrypted'));
  expect(click).not.toHaveBeenCalled();
});
