import { useId, useState, type ReactNode } from "react";
import type { AccountState, SyncPreferences } from "@origin-companion/shared";
import { Loader2, Unplug } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { formatDateTime } from "@/utils/format";
import { describeCooldown, SYNC_COOLDOWN_OPTIONS } from "./account-id";
import { ProfileImportForm } from "./ConnectAccountPanel";
import { sourceLabel } from "./sync-status";
import { SyncStatusPanel } from "./SyncStatusPanel";
import { useDisconnectAccount, useUpdateSyncPreferences } from "./use-account";

/** Account details, sync controls, file update and disconnect, for a connected account. */
export function ConnectedAccountSettings({ state }: { state: AccountState }) {
  const account = state.account;
  if (!account) return null;

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <Fact label="Player">{account.displayName ?? "Unknown name"}</Fact>
        <Fact label="Account ID">
          <span className="font-mono">{account.accountIdMasked ?? "Not in the imported file"}</span>
        </Fact>
        <Fact label="Connected with">{sourceLabel(account.connectedVia)}</Fact>
        <Fact label="Connected on">{formatDateTime(account.connectedAt)}</Fact>
      </dl>

      <Separator />
      <SyncStatusPanel state={state} />

      <Separator />
      <div className="space-y-2">
        <h3 className="text-sm font-medium">Update from a file</h3>
        <ProfileImportForm compact />
      </div>

      <Separator />
      <DisconnectAccountButton />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="section-label">{label}</dt>
      <dd className="truncate text-foreground/90">{children}</dd>
    </div>
  );
}

function DisconnectAccountButton() {
  const [open, setOpen] = useState(false);
  const disconnect = useDisconnectAccount();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) disconnect.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="text-destructive hover:text-destructive">
          <Unplug aria-hidden="true" />
          Disconnect account…
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Disconnect this account?</DialogTitle>
          <DialogDescription>
            This deletes the account and every stored profile snapshot from this
            computer. Your Warframe account itself is not affected, and you can
            connect again later. Progress you marked by hand is kept; clear it
            separately under "Stored on this device".
          </DialogDescription>
        </DialogHeader>

        {disconnect.isError && <InlineAlert tone="error">{disconnect.error.message}</InlineAlert>}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={disconnect.isPending}
            onClick={() => disconnect.mutate(undefined, { onSuccess: () => setOpen(false) })}
          >
            {disconnect.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Delete local data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Launch sync and cooldown preferences, saved as soon as they change. */
export function SyncPreferencesForm({ preferences }: { preferences: SyncPreferences }) {
  const update = useUpdateSyncPreferences();
  const launchId = useId();
  const cooldownId = useId();
  const cooldownHelpId = useId();

  const pending = update.isPending ? update.variables : undefined;
  const syncOnLaunch = pending?.syncOnLaunch ?? preferences.syncOnLaunch;
  const cooldownMinutes = pending?.cooldownMinutes ?? preferences.cooldownMinutes;

  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-start gap-3">
        <input
          id={launchId}
          type="checkbox"
          checked={syncOnLaunch}
          disabled={update.isPending}
          onChange={(event) => update.mutate({ syncOnLaunch: event.target.checked })}
          className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
        />
        <label htmlFor={launchId} className="cursor-pointer leading-relaxed">
          Sync when Origin Companion opens
          <span className="block text-xs text-muted-foreground">
            Only if the cooldown has passed since the last attempt.
          </span>
        </label>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={cooldownId} className="font-medium">
          Minimum time between live syncs
        </label>
        <select
          id={cooldownId}
          value={cooldownMinutes}
          disabled={update.isPending}
          aria-describedby={cooldownHelpId}
          onChange={(event) => update.mutate({ cooldownMinutes: Number(event.target.value) })}
          className="
            h-9 w-full rounded-md border border-input bg-input/30 px-3 text-sm
            [color-scheme:dark] outline-none
            focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50
            disabled:opacity-50 sm:w-64
          "
        >
          {SYNC_COOLDOWN_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {describeCooldown(minutes)}
            </option>
          ))}
        </select>
        <p id={cooldownHelpId} className="text-xs leading-relaxed text-muted-foreground">
          Failed attempts count too. Independently of this setting, live lookups are
          limited to 4 per hour and pause for 6 hours if Warframe's service asks to
          slow down.
        </p>
      </div>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {update.isPending ? "Saving…" : update.isError ? update.error.message : update.isSuccess ? "Saved." : ""}
      </p>
    </div>
  );
}
