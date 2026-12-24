import type { BackupDocument, BackupRestoreResult } from "@origin-companion/shared";

import { apiGet, apiSendText } from "@/services/api";

export const getBackup = () => apiGet<BackupDocument>("/api/backup", { cache: "no-store" });

export const restoreBackup = (text: string) => apiSendText<BackupRestoreResult>("/api/backup/restore", text);

/** Restores are refused above this size by the server too. */
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;

export function backupFileName(exportedAt: string): string {
  return `origin-companion-backup-${exportedAt.slice(0, 10)}.json`;
}

/** Saves a backup through the browser's download, without sending it anywhere. */
export function downloadBackup(backup: BackupDocument): void {
  const blob = new Blob([`${JSON.stringify(backup, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = backupFileName(backup.exportedAt);
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
