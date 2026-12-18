import { useCallback } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  backupFilename,
  clearAllData,
  createBackup,
  restoreBackup,
  type RestoreResult, type BackupSummary,
} from '@/lib/backup';

export type { RestoreResult };

const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
type ExportStatus = 'saved' | 'cancelled' | 'started';
const nativeBackup = registerPlugin<{
  save(options: { filename: string; contents: string }): Promise<{ status: 'saved' | 'cancelled' }>;
}>('IbadahBackup');

export function useDataBackup() {
  const exportData = useCallback(async (): Promise<ExportStatus> => {
    const filename = backupFilename();
    const contents = JSON.stringify(createBackup(), null, 2);
    if (new Blob([contents]).size > MAX_BACKUP_BYTES) return Promise.reject(new Error('Backup exceeds import limit'));
    if (Capacitor.getPlatform() === 'android') {
      return (await nativeBackup.save({ filename, contents })).status;
    }
    const blob = new Blob([contents], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'started';
  }, []);

  const importData = useCallback((file: File, approve: (preview: BackupSummary) => boolean): Promise<RestoreResult> => {
    return new Promise((resolve) => {
      if (!file.size || file.size > MAX_BACKUP_BYTES) return resolve({ status: 'invalid' });
      const reader = new FileReader();
      reader.onabort = () => resolve({ status: 'cancelled' });
      reader.onload = (e) => {
        try { resolve(restoreBackup(String(e.target?.result ?? ''), approve)); }
        catch { resolve({ status: 'unreadable' }); }
      };
      reader.onerror = () => resolve({ status: 'unreadable' });
      reader.readAsText(file);
    });
  }, []);

  const clearData = useCallback(() => clearAllData(), []);

  return { exportData, importData, clearData };
}
