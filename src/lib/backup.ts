import { normalizeHistory, validBackupEntry } from './backupValidation';
import { QADHA_COUNT_LIMIT, QADHA_PRAYERS } from './qadhaCounts';
import { QADHA_PROGRESS_KEY } from './qadhaProgress';

// All personal data lives on this device only. A backup file is therefore the
// user's single safety net — it must capture every key the app owns, not a
// subset. Keep APP_STORAGE_KEYS in sync whenever a new key is introduced.

export const APP_STORAGE_KEYS = [
  // Prayers
  'prayer-history',
  'prayer-streaks',
  'prayer-combo',
  // Qadha
  'qadha-prayer-counts',
  'qadha-daily-goal',
  'qadha-history',
  QADHA_PROGRESS_KEY,
  // Sawm qadha
  'sawm-qadha-count',
  'sawm-qadha-daily-goal',
  // Habits
  'habits-tracking',
  'habits-paused',
  'habits-level',
  'timebound-habits',
  'timebound-paused',
  'nafilah-history',
  // Missions
  'missions',
  'missions-completed',
  'missions-ended',
  // Achievements
  'achievements-unlocked',
  'achievements-initialized',
  // Preferences
  'app-prefs',
  'app-language',
  'onboarding-complete',
  'practice-guide-offered',
  'seen-tooltips',
  'backup-exported',
  'backup-restored',
  'notifications-last-pending-shown',
] as const;

export const BACKUP_VERSION = 2;

/**
 * v2 stores each key's raw string exactly as localStorage holds it. That keeps
 * the snapshot lossless for plain-string values ('easy', '5') as well as JSON
 * ones, and avoids re-serialising through a parse/stringify round trip.
 */
export interface BackupFile {
  app: 'qadha-tracker';
  version: number;
  exportedAt: string;
  entries: Record<string, string>;
}

/** Legacy shape written before the app went device-only. Still restorable. */
interface BackupFileV1 {
  version: 1;
  exportedAt: string;
  data: Record<string, unknown>;
}

const V1_FIELD_TO_KEY: Record<string, string> = {
  prayers: 'prayer-history',
  streaks: 'prayer-streaks',
  qadha: 'qadha-prayer-counts',
  qadhaGoal: 'qadha-daily-goal',
  habits: 'habits-tracking',
  habitsPaused: 'habits-paused',
  habitsLevel: 'habits-level',
};

export function createBackup(): BackupFile {
  const entries: Record<string, string> = {};
  for (const key of APP_STORAGE_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) entries[key] = value;
  }
  return {
    app: 'qadha-tracker',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    entries,
  };
}

export function backupFilename(date = new Date()): string {
  return `qadha-tracker-backup-${date.toISOString().slice(0, 10)}.json`;
}

export type RestoreResult =
  | { status: 'restored'; exportedAt: string | null; restored: number }
  | { status: 'unreadable' }
  | { status: 'cancelled' }
  | { status: 'invalid' };

/**
 * Normalises a parsed backup of any known version into a flat key/value map.
 * Returns null when the payload is not a backup this app wrote.
 */
function toEntries(parsed: unknown): Record<string, string> | null {
  if (typeof parsed !== 'object' || parsed === null) return null;

  const v2 = parsed as Partial<BackupFile>;
  if (v2.app === 'qadha-tracker' && v2.version === BACKUP_VERSION && isRecord(v2.entries)) {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(v2.entries)) {
      // Ignore anything that is not a key this app owns, so a tampered or
      // unrelated file cannot write arbitrary entries into localStorage.
      if (!(APP_STORAGE_KEYS as readonly string[]).includes(key)) continue;
      if (typeof value !== 'string') return null;
      out[key] = value;
    }
    return out;
  }

  const v1 = parsed as Partial<BackupFileV1>;
  if (v1.version === 1 && isRecord(v1.data)) {
    const out: Record<string, string> = {};
    for (const [field, value] of Object.entries(v1.data)) {
      if (!Object.prototype.hasOwnProperty.call(V1_FIELD_TO_KEY, field)) continue;
      const key = V1_FIELD_TO_KEY[field];
      if (!key || value === undefined || value === null) continue;
      out[key] = typeof value === 'string' ? value : JSON.stringify(value);
    }
    return out;
  }

  return null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function validQadhaEntries(entries: Record<string, string>): boolean {
  try {
    if ('prayer-history' in entries) entries['prayer-history'] = normalizeHistory(entries['prayer-history']);
    if (!Object.entries(entries).every(([key, value]) => validBackupEntry(key, value))) return false;
    if ('qadha-prayer-counts' in entries) {
      const counts: unknown = JSON.parse(entries['qadha-prayer-counts']);
      if (!isRecord(counts)) return false;
      for (const key of QADHA_PRAYERS) {
        if (!(key in counts)) continue; // older backups can omit zero-valued prayers
        const n = counts[key];
        if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > QADHA_COUNT_LIMIT) return false;
      }
    }
    if ('qadha-daily-goal' in entries) {
      const goal = Number(entries['qadha-daily-goal']);
      if (!Number.isInteger(goal) || goal < 1 || goal > 100) return false;
    }
    if (QADHA_PROGRESS_KEY in entries) {
      const p: unknown = JSON.parse(entries[QADHA_PROGRESS_KEY]);
      if (!isRecord(p) || Object.entries(p).some(([date, n]) =>
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof n !== 'number' || !Number.isSafeInteger(n) || n < 1)) return false;
    }
    if ('prayer-history' in entries) {
      const history: unknown = JSON.parse(entries['prayer-history']);
      if (!isRecord(history) || Object.values(history).some((day) => !isRecord(day) || ('prayers' in day && !isRecord(day.prayers)))) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export type BackupSummary = { clearsHistory: boolean; days: number; remaining: number; previousDays: number; previousRemaining: number; removed: string[] };

function summarize(entries: Record<string, string>) {
  const rows = JSON.parse(entries['prayer-history'] || '{}');
  const days = Object.values(rows).filter(row => {
    if (!isRecord(row)) return false;
    const prayers = isRecord(row.prayers) ? row.prayers : row;
    return Object.values(prayers).some(entry => {
      const status = isRecord(entry) ? entry.status : entry;
      return typeof status === 'string' && status !== 'pending';
    }) || (isRecord(row.sunnah) && Object.values(row.sunnah).some(items =>
      Array.isArray(items) && items.some(item => item?.completed === true)));
  }).length;
  const counts = JSON.parse(entries['qadha-prayer-counts'] || '{}');
  return { days, remaining: QADHA_PRAYERS.reduce((sum,k) => sum + (counts[k] || 0), 0) };
}

export function restoreBackup(fileContents: string, approve?: (preview: BackupSummary) => boolean): RestoreResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fileContents);
  } catch {
    return { status: 'unreadable' };
  }

  const entries = toEntries(parsed);
  if (!entries || Object.keys(entries).length === 0 || !validQadhaEntries(entries)) {
    return { status: 'invalid' };
  }

  const records = ['prayer-history','qadha-prayer-counts',QADHA_PROGRESS_KEY,'habits-tracking',
    'nafilah-history','sawm-qadha-count','missions','missions-ended','missions-completed','timebound-habits'];
  if (!records.some(key => key in entries)) return { status: 'invalid' };
  const previous = createBackup().entries;
  const incoming = summarize(entries);
  const old = summarize(previous);
  const removed = records.filter(key => key in previous && !(key in entries));
  const clearsHistory = old.days > 0 && incoming.days === 0;
  if (clearsHistory && !approve) return { status: 'cancelled' };
  if (approve && !approve({ ...incoming, clearsHistory, previousDays: old.days, previousRemaining: old.remaining, removed })) {
    return { status: 'cancelled' };
  }

  const replace = (snapshot: Record<string,string>) => {
    for (const key of APP_STORAGE_KEYS) localStorage.removeItem(key);
    for (const [key, value] of Object.entries(snapshot)) localStorage.setItem(key, value);
  };
  try { replace(entries); }
  catch {
    replace(previous);
    return { status: 'unreadable' };
  }

  const exportedAt =
    typeof (parsed as { exportedAt?: unknown }).exportedAt === 'string'
      ? (parsed as { exportedAt: string }).exportedAt
      : null;

  return { status: 'restored', exportedAt, restored: Object.keys(entries).length };
}

/** Erases every trace of the user's data from this device. */
export function clearAllData(): void {
  for (const key of APP_STORAGE_KEYS) localStorage.removeItem(key);
}
