import { useState } from "react";
import type { QuestLogView, QuestStatus } from "@origin-companion/shared";
import { Eye, EyeOff } from "lucide-react";

import { NativeSelect } from "@/components/common/NativeSelect";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/utils/format";
import { QUEST_STATUS_OPTIONS } from "./progression-labels";
import { useSetManualProgress } from "./use-progression";

/** Manual quest tracking; descriptions stay hidden until asked because they can spoil the story. */
export function QuestLog({ view }: { view: QuestLogView }) {
  const setManual = useSetManualProgress();
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());

  const toggle = (uniqueName: string) =>
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(uniqueName)) next.delete(uniqueName);
      else next.add(uniqueName);
      return next;
    });

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Public profile data does not include quests, so this log is yours to keep. {formatNumber(view.totals.complete)} complete,{" "}
        {formatNumber(view.totals.inProgress)} in progress, {formatNumber(view.totals.untracked)} not tracked. The list comes
        from the game data and may include a few keys that are not story quests.
      </p>
      {setManual.isError && <InlineAlert tone="error">{setManual.error.message}</InlineAlert>}

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border" aria-label="Quests">
        {view.quests.map((quest) => {
          const open = revealed.has(quest.uniqueName);
          const selectId = `quest-${quest.uniqueName}`;
          return (
            <li key={quest.uniqueName} className="space-y-2 px-3 py-2.5 text-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="min-w-0 font-medium">{quest.name}</p>
                <div className="flex shrink-0 items-center gap-2">
                  {quest.description && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-expanded={open}
                      onClick={() => toggle(quest.uniqueName)}
                      aria-label={`${open ? "Hide" : "Show"} description of ${quest.name} (may contain spoilers)`}
                    >
                      {open ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      {open ? "Hide" : "Description"}
                    </Button>
                  )}
                  <label className="sr-only" htmlFor={selectId}>
                    Status of {quest.name}
                  </label>
                  <NativeSelect
                    id={selectId}
                    value={quest.status ?? ""}
                    disabled={setManual.isPending}
                    onChange={(event) =>
                      setManual.mutate({
                        kind: "quest",
                        key: quest.uniqueName,
                        status: (event.target.value || null) as QuestStatus | null,
                      })
                    }
                    className="h-8 text-xs"
                  >
                    {QUEST_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              {open && quest.description && <p className="text-xs leading-relaxed text-muted-foreground">{quest.description}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
