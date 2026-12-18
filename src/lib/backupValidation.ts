import { QADHA_PRAYERS } from './qadhaCounts';
import { createDefaultSunnah, defaultDailyPrayers } from './prayerData';

function object(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function date(s: string) {
  const d = new Date(s + 'T12:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(+d) && d.toISOString().slice(0, 10) === s;
}
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const prayerName = (s: string) => QADHA_PRAYERS.some(name => name === s);
const validStatus = (v: unknown) => typeof v === 'string' && ['pending','ontime','late','jamaah','missed'].includes(v);

function validHistory(v: unknown) {
  return object(v) && Object.entries(v).every(([day, row]) => {
    if (!date(day) || !object(row)) return false;
    if (!('prayers' in row)) return Object.entries(row).every(([k,s]) => prayerName(k) && validStatus(s));
    if (!object(row.prayers) || !Object.entries(row.prayers).every(([k,p]) =>
      prayerName(k) && object(p) && validStatus(p.status) && (p.timestamp === undefined || count(p.timestamp)))) return false;
    return row.sunnah === undefined || (object(row.sunnah) && Object.entries(row.sunnah).every(([k,items]) =>
      prayerName(k) && Array.isArray(items) && items.every(i => object(i) && typeof i.id === 'string' &&
        typeof i.name === 'string' && typeof i.arabicName === 'string' && typeof i.completed === 'boolean')));
  });
}

// Preserve current records byte-for-byte. Convert flat prayer entries written by earlier versions.
export function normalizeHistory(raw: string) {
  const rows = JSON.parse(raw.replace(/"on-time"/g, '"ontime"'));
  if (!validHistory(rows)) throw Error('Invalid prayer day');
  for (const [day,row] of Object.entries(rows)) {
    if (object(row) && !row.prayers) rows[day] = {
      prayers: { ...defaultDailyPrayers, ...Object.fromEntries(Object.entries(row).map(([k,status]) => [k,{status}])) },
      sunnah: createDefaultSunnah(),
    };
  }
  return JSON.stringify(rows);
}

export function validBackupEntry(key: string, raw: string): boolean {
  switch (key) {
    case 'app-language': return ['sv','en','ar','tr'].includes(raw);
    case 'habits-level': return ['easy','medium','hard','sahabah','custom'].includes(raw);
    case 'onboarding-complete': case 'practice-guide-offered': case 'achievements-initialized': return ['0','1'].includes(raw);
    case 'notifications-last-pending-shown': return date(raw);
    case 'backup-exported': case 'backup-restored': return raw.length <= 64;
  }
  const v: unknown = JSON.parse(raw);
  switch (key) {
    case 'prayer-history': return validHistory(v);
    case 'qadha-prayer-counts': return object(v) && Object.keys(v).every(prayerName);
    case 'qadha-completed-by-day': return object(v) && Object.keys(v).every(date);
    case 'qadha-daily-goal': case 'prayer-combo': case 'sawm-qadha-count': return count(v);
    case 'sawm-qadha-daily-goal': return count(v) && Number(v) <= 30;
    case 'qadha-history': return Array.isArray(v) && v.every(d => object(d) && typeof d.date === 'string' && date(d.date) && count(d.total));
    case 'prayer-streaks': return object(v) && Object.entries(v).every(([k,m]) => prayerName(k) && object(m) && count(m.current) && count(m.best));
    case 'habits-paused': case 'timebound-paused': return Array.isArray(v) && v.every(x => typeof x === 'string');
    case 'habits-tracking': case 'timebound-habits': case 'nafilah-history':
      return object(v) && Object.entries(v).every(([d,r]) => date(d) && object(r) && Object.values(r).every(b => typeof b === 'boolean'));
    case 'missions': case 'missions-ended': case 'missions-completed':
      return Array.isArray(v) && v.every(m => object(m) && typeof m.id === 'string' && typeof m.actionId === 'string' &&
        ['prayer','habit','nafilah'].includes(String(m.actionType)) && typeof m.startDate === 'string' && date(m.startDate) &&
        count(m.days) && Number(m.days) >= 1 && Number(m.days) <= 36500 && (m.missesAllowed === undefined || count(m.missesAllowed)) &&
        ['active','ended','completed'].includes(String(m.status)) && (key !== 'missions-completed' || (count(m.bonus) && typeof m.completedAt === 'string')));
    case 'app-prefs': return object(v) && ['showArabic','showPoints','autoMarkMissed'].every(k => !(k in v) || typeof v[k] === 'boolean') &&
      (v.theme === undefined || ['light','dark','system'].includes(String(v.theme))) &&
      (v.autoMarkMissedTime === undefined || (typeof v.autoMarkMissedTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.autoMarkMissedTime)));
    case 'seen-tooltips': return object(v) && Object.values(v).every(x => typeof x === 'boolean');
    case 'achievements-unlocked': return object(v) && Object.values(v).every(x => typeof x === 'string');
    default: return false;
  }
}
