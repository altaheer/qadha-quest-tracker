import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useTranslation } from '@/lib/i18n';
import { useUserPrefs } from '@/hooks/useUserPrefs';
import { localeFor } from '@/lib/date';

const copy = {
  sv: {
    replay: 'Öva med snabbguiden', intro: 'Öva innan du börjar', introText: 'På mindre än en minut kan du prova hur du markerar och ångrar en bön. Det här är bara ett exempel. Dina egna uppgifter ändras inte.',
    practice: 'Prova att markera en bön', practiceText: 'Tryck på ”Markera som avklarad”. Prova sedan ”Ångra” för att ta tillbaka markeringen.',
    sample: 'Övning: Fajr', left: 'Kvar att ta igen: {count}', mark: 'Markera som avklarad', undo: 'Ångra', end: 'Nu kan du börja', endText: 'Under Qadha ser du vad du har kvar att ta igen. Under Böner registrerar du dagens böner. Under Vanor kan du välja en mall för vilka vanor du vill följa.',
    points: 'Du har valt att visa poäng. Poäng är ett sätt att uppmuntra dig, inte ett betyg på din tro. Du kan dölja poängen i Inställningar.',
    skip: 'Hoppa över guiden', start: 'Börja öva', done: 'Stäng guiden',
  },
  en: {
    replay: 'Practise with the quick guide', intro: 'Practise before you start', introText: 'In under a minute, try marking and undoing a prayer. This is only an example. Your own records won’t change.',
    practice: 'Try marking a prayer', practiceText: 'Tap “Mark as made up”. Then try “Undo” to take back the change.',
    sample: 'Practice: Fajr', left: 'Left to make up: {count}', mark: 'Mark as made up', undo: 'Undo', end: 'You’re ready to start', endText: 'In Qadha you can see what is left to make up. Use Prayers to record today’s prayers. In Habits, choose a preset for the habits you want to track.',
    points: 'You chose to show points. Points are for motivation, not a rating of your faith. You can hide points in Settings.',
    skip: 'Skip guide', start: 'Start practice', done: 'Close guide',
  },
  tr: {
    replay: 'Hızlı rehberle alıştırma yap', intro: 'Başlamadan önce alıştırma yap', introText: 'Bir dakikadan kısa sürede bir namazı işaretlemeyi ve işlemi geri almayı dene. Bu sadece bir örnek; kendi kayıtların değişmez.',
    practice: 'Bir namazı işaretlemeyi dene', practiceText: '“Kaza namazını kaydet” düğmesine dokun. Ardından “Geri al” düğmesini dene.',
    sample: 'Alıştırma: Sabah namazı', left: 'Kalan kaza namazı: {count}', mark: 'Kaza namazını kaydet', undo: 'Geri al', end: 'Başlamaya hazırsın', endText: 'Kaza bölümünde kalan namazlarını görebilirsin. Bugünün namazlarını Namazlar bölümüne kaydet. Alışkanlıklar bölümünde ise takip etmek istediklerin için bir şablon seçebilirsin.',
    points: 'Puanları göstermeyi seçtin. Puanlar sadece teşvik içindir; inancını ölçmez. Ayarlar’dan puanları gizleyebilirsin.',
    skip: 'Rehberi atla', start: 'Alıştırmaya başla', done: 'Rehberi kapat',
  },
  ar: {
    replay: 'تدرّب مع الدليل السريع', intro: 'تدرّب قبل البدء', introText: 'في أقل من دقيقة، جرّب تسجيل قضاء صلاة ثم التراجع عنه. هذا مجرد مثال ولن تتغير سجلاتك.',
    practice: 'جرّب تسجيل قضاء صلاة', practiceText: 'اضغط على «سجّل قضاء الصلاة»، ثم جرّب «تراجع» لإلغاء التسجيل.',
    sample: 'تمرين: صلاة الفجر', left: 'المتبقي للقضاء: {count}', mark: 'سجّل قضاء الصلاة', undo: 'تراجع', end: 'أنت جاهز للبدء', endText: 'في قسم القضاء يمكنك معرفة ما تبقّى عليك. سجّل صلوات اليوم في قسم الصلوات. وفي قسم العادات اختر قالبًا للعادات التي تريد متابعتها.',
    points: 'اخترت إظهار النقاط. النقاط للتشجيع فقط، وليست مقياسًا لإيمانك. يمكنك إخفاء النقاط من الإعدادات.',
    skip: 'تخطّ الدليل', start: 'ابدأ التمرين', done: 'أغلق الدليل',
  },
};

export function PracticeGuideReplay({ onClick }: { onClick: () => void }) {
  const { lang } = useTranslation();
  return <Button variant="outline" type="button" className="min-h-12 w-full justify-start whitespace-normal text-start" onClick={onClick}>{copy[lang].replay}</Button>;
}

export function PracticeGuide({ onClose }: { onClose: () => void }) {
  const { lang, t, isRTL } = useTranslation();
  const { showPoints } = useUserPrefs();
  const strings = copy[lang];
  const [step, setStep] = useState(0);
  const [marked, setMarked] = useState(false);
  const markRef = useRef<HTMLButtonElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const updateMarked = (value: boolean) => { moveFocus.current = true; setMarked(value); };
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (marked ? undoRef : markRef).current?.focus();
  }, [marked]);
  const previousFocus = useRef(document.activeElement as HTMLElement | null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { titleRef.current?.focus(); }, [step]);
  const count = new Intl.NumberFormat(localeFor(lang)).format(marked ? 1 : 2);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent dir={isRTL ? 'rtl' : 'ltr'} className="[&>button:last-child]:hidden max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl text-start" onOpenAutoFocus={(event) => { event.preventDefault(); titleRef.current?.focus(); }} onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (previousFocus.current?.isConnected && previousFocus.current !== document.body) previousFocus.current.focus();
        else {
          const heading = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main');
          heading?.setAttribute('tabindex', '-1');
          heading?.focus();
        }
      }}>
        <DialogTitle ref={titleRef} tabIndex={-1} className="pe-8 text-xl leading-snug">{[strings.intro, strings.practice, strings.end][step]}</DialogTitle>
        <DialogDescription className="text-start text-base leading-relaxed">{[strings.introText, strings.practiceText, strings.endText][step]}</DialogDescription>
        {step === 1 && <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
          <p className="font-semibold">{strings.sample}</p>
          <p className="text-base" role="status">{strings.left.replace('{count}', count)}</p>
          <div className="flex flex-wrap gap-2">
            <Button ref={markRef} className="min-h-12 gap-2 whitespace-normal" disabled={marked} onClick={() => updateMarked(true)}><Check aria-hidden="true" className="h-5 w-5 shrink-0" />{strings.mark}</Button>
            <Button ref={undoRef} variant="outline" className="min-h-12" disabled={!marked} onClick={() => updateMarked(false)}>{strings.undo}</Button>
          </div>
        </div>}
        {step === 2 && showPoints && <p className="rounded-xl bg-muted/40 p-4 text-base leading-relaxed">{strings.points}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {step > 0 && <Button variant="outline" className="min-h-12" onClick={() => setStep(step - 1)}>{t('common.back')}</Button>}
          <Button className="min-h-12" onClick={() => step === 2 ? onClose() : setStep(step + 1)}>{step === 0 ? strings.start : step === 1 ? t('common.next') : strings.done}</Button>
          {step < 2 && <Button variant="ghost" className="min-h-12" onClick={onClose}>{strings.skip}</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
