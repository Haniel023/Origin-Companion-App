import { useId, useState } from "react";
import type { FarmAdvice } from "@origin-companion/shared";

import { NativeSelect } from "@/components/common/NativeSelect";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/utils/format";
import { formatDuration, formatPlatinum } from "./market-format";

const DEFAULT_MINUTES = 5;

interface FarmVsBuyProps {
  farm: FarmAdvice;
  /** Typical in-game asking price (median of the best asks), when there is one. */
  price: number | null;
}

/** Estimated farming time against the current asking price. Estimates, never guarantees. */
export function FarmVsBuy({ farm, price }: FarmVsBuyProps) {
  const [minutesText, setMinutesText] = useState(String(DEFAULT_MINUTES));
  const [sourceIndex, setSourceIndex] = useState(0);
  const minutesId = useId();
  const sourceId = useId();

  const source = farm.sources[sourceIndex] ?? farm.sources[0];
  const minutes = Number(minutesText);
  const validMinutes = Number.isFinite(minutes) && minutes >= 1 && minutes <= 180;

  return (
    <div className="space-y-3 text-sm">
      {farm.gameItemName && (
        <p className="text-xs text-muted-foreground">Drop data from the local game data for “{farm.gameItemName}”.</p>
      )}

      {!source ? (
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          {farm.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : (
        <>
          <ul className="space-y-1" aria-label="Ways to farm it">
            {farm.sources.map((entry) => (
              <li key={entry.location} className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span>{entry.location}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {entry.chance}% · about {formatNumber(entry.expectedRuns)} {entry.isRelic ? "relics" : "runs"}
                </span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {farm.sources.length > 1 && (
              <div className="space-y-1">
                <label htmlFor={sourceId} className="text-xs text-muted-foreground">
                  Farm from
                </label>
                <NativeSelect id={sourceId} value={sourceIndex} onChange={(event) => setSourceIndex(Number(event.target.value))} className="w-full">
                  {farm.sources.map((entry, index) => (
                    <option key={entry.location} value={index}>
                      {entry.location}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}
            <div className="space-y-1">
              <label htmlFor={minutesId} className="text-xs text-muted-foreground">
                Minutes per {source.isRelic ? "relic opened" : "run"}
              </label>
              <Input
                id={minutesId}
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                value={minutesText}
                onChange={(event) => setMinutesText(event.target.value)}
                aria-invalid={!validMinutes}
              />
            </div>
          </div>

          {!validMinutes ? (
            <p role="alert" className="text-xs text-destructive">
              Enter between 1 and 180 minutes.
            </p>
          ) : (
            <FarmEstimate expectedRuns={source.expectedRuns} runs90={source.runs90} minutes={minutes} price={price} />
          )}

          {farm.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {farm.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

interface EstimateProps {
  expectedRuns: number;
  runs90: number;
  minutes: number;
  price: number | null;
}

function FarmEstimate({ expectedRuns, runs90, minutes, price }: EstimateProps) {
  const averageMinutes = expectedRuns * minutes;
  const unluckyMinutes = runs90 * minutes;
  const perHour = price !== null && averageMinutes > 0 ? price / (averageMinutes / 60) : null;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-background/40 p-3" aria-live="polite">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Farming, on average</dt>
          <dd className="stat-value text-xl">{formatDuration(averageMinutes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">9 in 10 players within</dt>
          <dd className="stat-value text-xl">{formatDuration(unluckyMinutes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Buying, typical ask</dt>
          <dd className="stat-value text-xl text-primary">{formatPlatinum(price)}</dd>
        </div>
      </dl>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {perHour === null
          ? "No in-game sellers right now, so there is no price to compare."
          : `Buying saves about ${formatDuration(averageMinutes)} of farming on average, roughly ${formatPlatinum(perHour)} per hour saved. If an hour of play is worth more than that to you, buying is the faster route; farming is free.`}{" "}
        These are estimates from drop chances, not guarantees.
      </p>
    </div>
  );
}
