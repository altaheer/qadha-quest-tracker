import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Sparkles } from 'lucide-react';
import { QadhaSetupDialog } from '@/components/QadhaSetupDialog';
import { QadhaPrayerRow } from '@/components/QadhaPrayerRow';
import { useQadhaPrayers, PrayerCounts } from '@/hooks/useQadhaPrayers';
import { useUserPrefs } from '@/hooks/useUserPrefs';
import { useTranslation } from '@/lib/i18n';
import { localeFor } from '@/lib/date';
import { PageHint } from '@/components/PageHint';
import { EmptyState, Page, PageHeader, Panel, SectionLabel, Stat } from '@/components/common';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { writeStorage } from '@/lib/localStore';
import { readQadhaCounts } from '@/lib/qadhaCounts';
import { readProgress, QADHA_PROGRESS_KEY, todayKey } from '@/lib/qadhaProgress';
import { useSawmQadha } from '@/hooks/useSawmQadha';

const PRAYERS: { key: keyof PrayerCounts; nameKey: string; arabicName: string }[] = [
  { key: 'fajr', nameKey: 'prayerNames.fajr', arabicName: 'الفجر' },
  { key: 'dhuhr', nameKey: 'prayerNames.dhuhr', arabicName: 'الظهر' },
  { key: 'asr', nameKey: 'prayerNames.asr', arabicName: 'العصر' },
  { key: 'maghrib', nameKey: 'prayerNames.maghrib', arabicName: 'المغرب' },
  { key: 'isha', nameKey: 'prayerNames.isha', arabicName: 'العشاء' },
];

const GOAL_MIN = 1;
const GOAL_MAX = 100;

export type UndoPrayer = { prayer: keyof PrayerCounts; day: string; remaining: number; completed: number } | null;

export default function Qadha({ last, setLast }: { last: UndoPrayer; setLast: (action: UndoPrayer) => void }) {
  const { t, lang } = useTranslation();
  const { showArabic } = useUserPrefs();
  const {
    counts,
    dailyGoal,
    setDailyGoal,
    increment,
    setCount,
    resetAll,
    totalPrayers,
    calculateDaysToComplete,
  } = useQadhaPrayers();
  const sawm = useSawmQadha();

  const daysToComplete = calculateDaysToComplete();
  const [day, setDay] = useState(todayKey);
  const [progress, setProgress] = useState(readProgress);
  const done = progress[day] ?? 0;
  const goalReached = done >= dailyGoal;
  useEffect(() => {
    const refresh = () => setDay(todayKey());
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer); };
  }, []);
  const changeCompletion = (prayer: keyof PrayerCounts, undoing: boolean) => {
    const date = todayKey();
    const current = readQadhaCounts(localStorage.getItem('qadha-prayer-counts'));
    const log = readProgress();
    if (undoing) {
      if (!last || date !== last.day || current[prayer] !== last.remaining || log[date] !== last.completed) return;
    } else if (current[prayer] < 1) return;
    const delta = undoing ? -1 : 1;
    current[prayer] -= delta;
    log[date] = (log[date] ?? 0) + delta;
    if (!log[date]) delete log[date];
    writeStorage({
      'qadha-prayer-counts': JSON.stringify(current),
      [QADHA_PROGRESS_KEY]: JSON.stringify(log),
    });
    setDay(date);
    setProgress(log);
    setLast(undoing ? null : { prayer, day: date, remaining: current[prayer], completed: log[date] });
  };
  const undo = () => { if (last) changeCompletion(last.prayer, true); };
  const canUndo = last && last.day === day && counts[last.prayer] === last.remaining && done === last.completed;

  /** The date the backlog reaches zero at the current pace. */
  const completionLabel = useMemo(() => {
    if (!isFinite(daysToComplete) || daysToComplete <= 0) return null;
    const date = new Date();
    date.setDate(date.getDate() + daysToComplete);
    return new Intl.DateTimeFormat(localeFor(lang), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }, [daysToComplete, lang]);

  const sawmCompletionLabel = useMemo(() => {
    const days = sawm.daysToComplete;
    if (!isFinite(days) || days <= 0 || sawm.count <= 0 || sawm.dailyGoal <= 0) return null;
    const date = new Date();
    date.setDate(date.getDate() + days);
    return new Intl.DateTimeFormat(localeFor(lang), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }, [sawm.daysToComplete, sawm.count, sawm.dailyGoal, lang]);

  const adjustGoal = (delta: number) =>
    setDailyGoal(Math.min(GOAL_MAX, Math.max(GOAL_MIN, dailyGoal + delta)));

  const handleResetAll = () => {
    if (window.confirm(t('qadha.resetAllConfirm'))) { setLast(null); resetAll(); }
  };

  return (
    <Page>
      <PageHeader title={t('qadha.title')} subtitle={t('qadha.subtitle')} />

      <PageHint id="qadha" />

      {(totalPrayers > 0 || done > 0) && (
        <Panel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{t('qadhaProgress.title')}</p>
            <p className="text-sm text-primary" role="status">
              {t('qadhaProgress.ratio').replace('{done}', done.toLocaleString(localeFor(lang))).replace('{goal}', dailyGoal.toLocaleString(localeFor(lang)))}
              {goalReached && <span className="ms-2">{t('qadhaProgress.reached')}</span>}
            </p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full rounded-full bg-primary motion-safe:transition-all" style={{ width: `${Math.min(done / dailyGoal, 1) * 100}%` }} />
          </div>
          {canUndo && last && <p role="status" className="mt-2 text-sm font-medium">
            ✓ {t(`prayerNames.${last.prayer}` as never)} · {last.remaining} {t('home.remaining')}
          </p>}
          {canUndo && <button type="button" className="mt-2 min-h-12 text-sm font-medium text-primary underline" onClick={undo}>{t('qadhaProgress.undo')}</button>}
        </Panel>
      )}

      {totalPrayers === 0 ? (
        <EmptyState icon={Sparkles} title={done ? t('qadhaProgress.allDone') : t('qadha.empty')} description={done ? undefined : t('qadha.emptyDesc')} />
      ) : (
        /* The one number this screen exists to show, and how long it will take. */
        <Panel className="animate-rise">
          <div className="px-5 pb-5 pt-6">
            <Stat
              size="hero"
              tone="primary"
              value={<AnimatedNumber value={totalPrayers} display={totalPrayers.toLocaleString(localeFor(lang))} />}
              label={t('qadha.totalRemaining')}
            />
          </div>

          <div className="flex items-center gap-4 border-t border-border/70 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-[0.8125rem] font-medium text-foreground">{t('qadha.dailyGoal')}</p>
              <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                {completionLabel
                  ? `${t('qadha.atThisPace')} · ${completionLabel}`
                  : t('qadha.noGoal')}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => adjustGoal(-1)}
                disabled={dailyGoal <= GOAL_MIN}
                aria-label={t('qadha.decrease').replace('{prayer}', t('qadha.dailyGoal'))}
                className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition-colors duration-base ease-brand hover:bg-primary/[0.09] disabled:opacity-25 disabled:hover:bg-transparent"
              >
                <Minus className="h-4 w-4" strokeWidth={2.25} />
              </button>
              <span className="w-10 text-center font-display text-xl font-semibold tabular-nums text-foreground">
                {dailyGoal}
              </span>
              <button
                type="button"
                onClick={() => adjustGoal(1)}
                disabled={dailyGoal >= GOAL_MAX}
                aria-label={t('qadha.increase').replace('{prayer}', t('qadha.dailyGoal'))}
                className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition-colors duration-base ease-brand hover:bg-primary/[0.09] disabled:opacity-25 disabled:hover:bg-transparent"
              >
                <Plus className="h-4 w-4" strokeWidth={2.25} />
              </button>
            </div>
          </div>
        </Panel>
      )}

      <SectionLabel>{t('qadha.byPrayer')}</SectionLabel>

      {/* All five visible at once — the backlog at a glance is the whole point. */}
      <Panel className="divide-y divide-border/70">
        {PRAYERS.map((prayer) => {
          const name = t(prayer.nameKey as never);
          return (
            <QadhaPrayerRow
              key={prayer.key}
              editLabel={{ sv: 'Ändra antal', en: 'Edit count', tr: 'Sayıyı değiştir', ar: 'تعديل العدد' }[lang]}
              name={name}
              arabicName={prayer.arabicName}
              showArabic={showArabic}
              count={counts[prayer.key]}
              onIncrement={() => { setLast(null); increment(prayer.key); }}
              onDecrement={() => changeCompletion(prayer.key, false)}
              onSetCount={(next) => { setLast(null); setCount(prayer.key, next); }}
              incrementLabel={t('qadha.increase').replace('{prayer}', name)}
              decrementLabel={t('qadhaProgress.done').replace('{prayer}', name)}
            />
          );
        })}
      </Panel>

      <div className="pt-4">
        <QadhaSetupDialog onApplied={() => setLast(null)} />
      </div>


      <SectionLabel>{t('sawm.title')}</SectionLabel>
      <Panel className="animate-rise">
        <div className="px-5 pb-5 pt-6">
          <Stat
            size="lg"
            tone={sawm.count === 0 ? 'muted' : 'primary'}
            value={<AnimatedNumber value={sawm.count} display={sawm.count.toLocaleString(localeFor(lang))} />}
            label={t('sawm.remaining')}
          />
          <p className="mt-2 text-[0.8125rem] text-muted-foreground">{t('sawm.subtitle')}</p>
        </div>
        <div className="flex items-center gap-4 border-t border-border/70 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[0.8125rem] font-medium text-foreground">{t('sawm.dailyGoal')}</p>
            <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
              {sawmCompletionLabel
                ? `${t('sawm.atThisPace')} · ${sawmCompletionLabel}`
                : sawm.count > 0 ? t('sawm.remaining') : t('sawm.emptyDesc')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => sawm.setDailyGoal(sawm.dailyGoal - 1)}
              disabled={sawm.dailyGoal <= 0}
              aria-label={t('sawm.decrease')}
              className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition-colors duration-base ease-brand hover:bg-primary/[0.09] disabled:opacity-25"
            >
              <Minus className="h-4 w-4" strokeWidth={2.25} />
            </button>
            <span className="w-10 text-center font-display text-xl font-semibold tabular-nums text-foreground">
              {sawm.dailyGoal}
            </span>
            <button
              type="button"
              onClick={() => sawm.setDailyGoal(sawm.dailyGoal + 1)}
              disabled={sawm.dailyGoal >= 30}
              aria-label={t('sawm.increase')}
              className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition-colors duration-base ease-brand hover:bg-primary/[0.09] disabled:opacity-25"
            >
              <Plus className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3 border-t border-border/70 px-5 py-4">
          <button
            type="button"
            onClick={() => sawm.decrement()}
            disabled={sawm.count <= 0}
            aria-label={t('sawm.decrease')}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => sawm.increment()}
            aria-label={t('sawm.increase')}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {sawm.count > 0 && (
          <div className="flex justify-center border-t border-border/70 px-5 py-3">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t('sawm.resetConfirm'))) sawm.reset();
              }}
              className="text-[0.8125rem] text-muted-foreground transition-colors hover:text-destructive"
            >
              {t('sawm.reset')}
            </button>
          </div>
        )}
      </Panel>

      {totalPrayers > 0 && (
        <div className="flex justify-center pt-8">
          <button
            type="button"
            onClick={handleResetAll}
            className="rounded-full px-4 py-2 text-[0.8125rem] text-muted-foreground transition-colors duration-base ease-brand hover:text-destructive"
          >
            {t('qadha.resetAll')}
          </button>
        </div>
      )}
    </Page>
  );
}
