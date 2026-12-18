import { QADHA_COUNT_LIMIT } from '@/lib/qadhaCounts';
import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { QadhaSetupFlow } from '@/components/QadhaSetupFlow';
import { useQadhaPrayers } from '@/hooks/useQadhaPrayers';
import { useTranslation } from '@/lib/i18n';

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/**
 * The Qadha page's entry point into the same guided flow onboarding uses —
 * for anyone who skipped it at the start, or who wants to redo the estimate.
 */
export function QadhaSetupDialog({ onApplied }: { onApplied?: () => void }) {
  const { t, isRTL, lang } = useTranslation();
  const { totalPrayers } = useQadhaPrayers();
  const [open, setOpen] = useState(false);
  /** Remounts the flow on each open so it starts at the first question. */
  const [runId, setRunId] = useState(0);

  const [draft, setDraft] = useState<string[] | null>(null);
  const valid = draft?.every(n => /^\d+$/.test(n) && Number(n) <= QADHA_COUNT_LIMIT);
  const handleApply = () => {
    if (!draft || !valid) return;
    if (totalPrayers > 0 && !window.confirm(t('qadhaProgress.replacePlan'))) return;
    const next = Object.fromEntries(PRAYERS.map((p,i) => [p, Number(draft[i])]));
    localStorage.setItem('qadha-prayer-counts', JSON.stringify(next));
    window.dispatchEvent(new Event('qadha-updated'));
    onApplied?.();
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setDraft(null);
        setOpen(next);
        if (next) setRunId((n) => n + 1);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          {t('qadhaSetup.open')}
        </Button>
      </DialogTrigger>
      <DialogContent dir={isRTL ? 'rtl' : 'ltr'} className="max-h-[85vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-start">{t('qadhaSetup.open')}</DialogTitle>
          <DialogDescription className="text-start">{t('qadhaSetup.intro')}</DialogDescription>
        </DialogHeader>

        {draft ? <div className="space-y-3">
          <p className="text-sm">{{sv:'Kontrollera och justera antalet per bön.',en:'Review and adjust each prayer count.',tr:'Her namazın sayısını kontrol edip düzenle.',ar:'راجع عدد كل صلاة وعدّله.'}[lang]}</p>
          {PRAYERS.map((key,i) => <label key={key} className="flex flex-wrap items-center justify-between gap-2">
            {t(`prayerNames.${key}` as never)}
            <input autoFocus={i === 0} className="min-h-12 w-32 rounded-lg bg-secondary px-3" inputMode="numeric"
              maxLength={7} value={draft[i]} onChange={event => {
                const value = event.target.value;
                if (/^\d*$/.test(value) && Number(value) <= QADHA_COUNT_LIMIT)
                  setDraft(draft.map((old,j) => i === j ? value : old));
              }} />
          </label>)}
          <Button className="w-full" disabled={!valid} onClick={handleApply}>{t('common.save')}</Button>
          <Button variant="ghost" className="w-full" onClick={() => setDraft(null)}>{t('common.back')}</Button>
        </div> : <QadhaSetupFlow key={runId} onApply={n => setDraft(PRAYERS.map(() => String(n)))} />}
      </DialogContent>
    </Dialog>
  );
}
