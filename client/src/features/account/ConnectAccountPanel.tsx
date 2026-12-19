import { useId, useState, type FormEvent } from "react";
import { FileUp, KeyRound, Link2, Loader2, Upload } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { accountIdProblem, MAX_IMPORT_BYTES, normalizeAccountId } from "./account-id";
import { useConnectAccount, useImportProfile } from "./use-account";

/** Two ways to connect: a live account ID lookup, or a profile file. */
export function ConnectAccountPanel() {
  return (
    <Tabs defaultValue="account-id" className="gap-4">
      <TabsList className="w-full sm:w-fit">
        <TabsTrigger value="account-id">
          <KeyRound aria-hidden="true" />
          Account ID
        </TabsTrigger>
        <TabsTrigger value="import">
          <FileUp aria-hidden="true" />
          Import file
        </TabsTrigger>
      </TabsList>

      <TabsContent value="account-id">
        <AccountIdForm />
      </TabsContent>
      <TabsContent value="import">
        <ProfileImportForm />
      </TabsContent>
    </Tabs>
  );
}

export function AccountIdForm() {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const connect = useConnectAccount();

  const inputId = useId();
  const helpId = useId();
  const errorId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const found = accountIdProblem(value);
    setProblem(found);

    if (!found) {
      connect.mutate(normalizeAccountId(value));
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="text-sm font-medium">
          Warframe account ID
        </label>
        <Input
          id={inputId}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setProblem(null);
          }}
          placeholder="24 hexadecimal characters"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={64}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${errorId} ${helpId}` : helpId}
          className="font-mono"
        />
        {problem && (
          <p id={errorId} className="text-xs text-destructive">
            {problem}
          </p>
        )}
        <p id={helpId} className="text-xs leading-relaxed text-muted-foreground">
          Your public profile is looked up once now, then at most once per sync
          cooldown. Check the ID carefully: community reports say repeated lookups
          with wrong IDs can get your network temporarily blocked from logging in
          to Warframe.
        </p>
      </div>

      <details className="rounded-lg border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Where do I find my account ID?
        </summary>
        <div className="mt-2 space-y-2">
          <p>
            These methods are reported by the community and are not documented by
            Digital Extremes:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              While signed in on warframe.com, open{" "}
              <code className="font-mono text-foreground">warframe.com/api/user-data</code>{" "}
              in the same browser and copy the value after{" "}
              <code className="font-mono text-foreground">"user_id"</code>.
            </li>
            <li>
              On PC, open{" "}
              <code className="font-mono break-all text-foreground">%LOCALAPPDATA%\Warframe\EE.log</code>{" "}
              and find the line containing{" "}
              <code className="font-mono text-foreground">Logged in</code>; the ID is in parentheses.
            </li>
          </ul>
          <p>Origin Companion only needs the ID. Never share your password or cookies.</p>
        </div>
      </details>

      {connect.isError && (
        <InlineAlert tone="error" title="Could not connect">
          {connect.error.message}
        </InlineAlert>
      )}

      <Button type="submit" disabled={connect.isPending}>
        {connect.isPending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Looking up profile…
          </>
        ) : (
          <>
            <Link2 aria-hidden="true" />
            Connect account
          </>
        )}
      </Button>
    </form>
  );
}

interface ProfileImportFormProps {
  /** Hides the step-by-step instructions (for updating an existing account). */
  compact?: boolean;
}

export function ProfileImportForm({ compact = false }: ProfileImportFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const importProfile = useImportProfile();

  const inputId = useId();
  const helpId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!file) {
      setProblem("Choose a profile file first.");
      return;
    }
    if (file.size === 0) {
      setProblem("That file is empty.");
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      setProblem("That file is larger than 15 MB, which is far bigger than a profile export.");
      return;
    }

    let contents: string;
    try {
      contents = await file.text();
    } catch {
      setProblem("The file could not be read.");
      return;
    }

    setProblem(null);
    importProfile.mutate(contents);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {!compact && (
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>
            In a browser, open{" "}
            <code className="font-mono break-all text-foreground">
              https://api.warframe.com/cdn/getProfileViewingData.php?playerId=YOUR_ACCOUNT_ID
            </code>{" "}
            with your own account ID.
          </li>
          <li>Save the page (Ctrl+S) as a .json or .html file.</li>
          <li>Choose that file below.</li>
        </ol>
      )}

      <div className="space-y-1.5">
        <label htmlFor={inputId} className="text-sm font-medium">
          Profile file
        </label>
        <Input
          id={inputId}
          type="file"
          accept=".json,.html,.htm,.txt,application/json,text/html,text/plain"
          aria-describedby={helpId}
          aria-invalid={problem ? true : undefined}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setProblem(null);
            importProfile.reset();
          }}
          className="cursor-pointer"
        />
        <p id={helpId} className="text-xs leading-relaxed text-muted-foreground">
          The file goes only to your local Origin Companion server and is stored in
          its database on this computer.
        </p>
        {problem && <p className="text-xs text-destructive">{problem}</p>}
      </div>

      {importProfile.isError && (
        <InlineAlert tone="error" title="Import failed">
          {importProfile.error.message}
        </InlineAlert>
      )}
      {importProfile.isSuccess && <InlineAlert tone="success">{importProfile.data.message}</InlineAlert>}

      <Button type="submit" variant={compact ? "outline" : "default"} disabled={importProfile.isPending}>
        {importProfile.isPending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Upload aria-hidden="true" />
        )}
        {compact ? "Import newer file" : "Import profile"}
      </Button>
    </form>
  );
}
