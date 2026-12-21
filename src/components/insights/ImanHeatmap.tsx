import { useMemo } from 'react';
import { useTranslation } from '@/lib/i18n';

interface ImanHeatmapProps {
  data: { date: string; level: number }[];
}

export function ImanHeatmap({ data }: ImanHeatmapProps) {
  const { t, lang } = useTranslation();
  const getLevelColor = (level: number) => {
    switch (level) {
      case 0: return 'bg-muted/50';
      case 1: return 'bg-primary/20';
      case 2: return 'bg-primary/40';
      case 3: return 'bg-primary/60';
      case 4: return 'bg-primary/80';
      case 5: return 'bg-primary';
      default: return 'bg-muted/50';
    }
  };

  // Group data by week for display
  const weeks = useMemo(() => {
    const result: { date: string; level: number }[][] = [];
    let currentWeek: { date: string; level: number }[] = [];

    data.forEach((day, index) => {
      const date = new Date(day.date + 'T12:00:00');
      if (index === 0) {
        // Pad the first week with empty days
        const dayOfWeek = date.getDay();
        for (let i = 0; i < dayOfWeek; i++) {
          currentWeek.push({ date: '', level: -1 });
        }
      }

      currentWeek.push(day);

      if (currentWeek.length === 7) {
        result.push(currentWeek);
        currentWeek = [];
      }
    });

    if (currentWeek.length > 0) {
      result.push(currentWeek);
    }

    return result;
  }, [data]);

  const monthFormat = new Intl.DateTimeFormat(lang, { month: 'short' });
  const dayFormat = new Intl.DateTimeFormat(lang, { weekday: 'narrow' });
  const legend = { sv: ['Mindre','Mer'], tr: ['Az','Çok'], en: ['Less','More'], ar: ['أقل','أكثر'] }[lang];
  return (
    <div className="gradient-card rounded-xl p-4 shadow-card border border-border/50">
      <div role="region" aria-label={t('insights.heatmap')} tabIndex={0} className="overflow-x-auto pb-2">
        <div className="grid gap-x-1 gap-y-1 text-xs text-muted-foreground" style={{
          width: 'max-content', gridTemplateColumns: `auto repeat(${weeks.length}, 0.875rem)`,
        }}>
          {weeks.map((week, i) => {
            const first = week.find(day => day.date && day.date.endsWith('-01'));
            if (!first) return null;
            return <span key={first.date} className="whitespace-nowrap" style={{gridRow:1,gridColumn:i+2}}>
              {monthFormat.format(new Date(first.date + 'T12:00:00'))}
            </span>;
          })}
          {Array.from({length:7}, (_,d) =>
            <span key={d} style={{gridRow:d+2,gridColumn:1}} className="leading-none text-center">
              {dayFormat.format(new Date(2026,0,4+d))}
            </span>)}
          {weeks.map((week,i) => week.map((day,d) =>
            <div key={i+'-'+d} style={{gridRow:d+2,gridColumn:i+2}}
              className={`w-3.5 h-3.5 rounded-sm ${day.level >= 0 ? getLevelColor(day.level) : 'bg-transparent'}`}
              title={day.date ? `${day.date}: ${t('insightsLabels.level')} ${day.level}` : ''} />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-end items-center gap-1 mt-2 text-xs text-muted-foreground">
        <span>{legend[0]}</span>
        {[0,1,2,3,4,5].map(level =>
          <div key={level} className={`w-2.5 h-2.5 rounded-sm ${getLevelColor(level)}`} />)}
        <span>{legend[1]}</span>
      </div>
    </div>
  );
}
