import { useRef, useState, type ChangeEvent } from "react";
import type { BackupRestoreResult } from "@origin-companion/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Upload } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadBackup, getBackup, MAX_BACKUP_BYTES, restoreBackup } from "./backup-api";

function summary(result: BackupRestoreResult): string {
  const parts = [
    [result.manualProgress, "manual progress entry", "manual progress entries"],
    [result.inventory, "inventory entry", "inventory entries"],
    [result.craftTargets, "crafting target", "crafting targets"],
    [result.watchlist, "watched item", "watched items"],
    [result.preferences, "preference group", "preference groups"],
  ] as const;
  return parts.map(([count, one, many]) => `${count} ${count === 1 ? one : many}`).join(", ");
}

/** Download what you entered as a file, or replace it from one. */
export function BackupPanel() {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; text: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [restored, setRestored] = useState<BackupRestoreResult | null>(null);

  const download = useMutation({ mutationFn: getBackup, onSuccess: downloadBackup });
  const restore = useMutation({
    mutationFn: (text: string) => restoreBackup(text),
    onSuccess: (result) => {
      setRestored(result);
      setPending(null);
      // Everything you entered may have changed: reload every view.
      void queryClient.invalidateQueries();
    },
  });

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setFileError(null);
    setRestored(null);
    restore.reset();
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setFileError("That file is larger than any backup this app writes (2 MB).");
      return;
    }
    setPending({ name: file.name, text: await file.text() });
  }

  return (
    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
      <p>
        A backup file holds what you entered yourself: manual progress, goals and spoiler setting, sync and market preferences,
        the watchlist, inventory and crafting plan. It contains no account ID, profile data or downloaded game data, so
        reconnect your account after restoring on a new device.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={download.isPending} onClick={() => download.mutate()}>
          {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          Download backup
        </Button>
        <Button variant="outline" size="sm" disabled={restore.isPending} onClick={() => fileInput.current?.click()}>
          <Upload aria-hidden="true" />
          Restore from file…
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Backup file to restore"
          onChange={(event) => void chooseFile(event)}
        />
      </div>
      {download.isError && <InlineAlert tone="error">{download.error.message}</InlineAlert>}
      {fileError && <InlineAlert tone="error">{fileError}</InlineAlert>}
      {restored && <InlineAlert tone="success">Restored {summary(restored)}.</InlineAlert>}
      <p className="text-xs">
        For a full copy of the local database, including the connected account, run{" "}
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">npm run db:backup -w server</code>.
      </p>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPending(null);
            restore.reset();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore this backup?</DialogTitle>
            <DialogDescription>
              Your manual progress, goals, preferences, watchlist, inventory and crafting plan will be replaced by the contents
              of {pending?.name ?? "the file"}. Your account and downloaded data stay as they are.
            </DialogDescription>
          </DialogHeader>
          {restore.isError && (
            <InlineAlert tone="error">
              {restore.error.message}
              {restore.error instanceof ApiError && restore.error.issues.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {restore.error.issues.slice(0, 5).map((issue, index) => (
                    <li key={index}>
                      {issue.path ? `${issue.path}: ` : ""}
                      {issue.message}
                    </li>
                  ))}
                </ul>
              )}
            </InlineAlert>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" disabled={restore.isPending || pending === null} onClick={() => pending && restore.mutate(pending.text)}>
              {restore.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              Replace with backup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
