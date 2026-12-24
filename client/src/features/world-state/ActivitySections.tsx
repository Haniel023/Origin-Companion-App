import { useState } from "react";
import type { Fissure, WorldStateView } from "@origin-companion/shared";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNumber } from "@/utils/format";
import { ActivityCard } from "./ActivityCard";
import { accessBadge, capitalize, formatTimeLeft, isLive } from "./world-state-format";

interface SectionProps {
  view: WorldStateView;
  now: number;
}

function Empty({ children }: { children: string }) {
  return <p className="text-muted-foreground">{children}</p>;
}

type FissureTab = "normal" | "steel" | "storm";

function FissureRows({ fissures, now }: { fissures: Fissure[]; now: number }) {
  if (fissures.length === 0) return <Empty>None open in the latest data.</Empty>;
  return (
    <ul className="divide-y divide-border">
      {fissures.map((fissure) => (
        <li key={fissure.id} className="flex items-center justify-between gap-3 py-2">
          <div className="min-w-0">
            <p className="truncate font-medium">
              <span className="text-primary">{fissure.tier}</span> · {fissure.missionType}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {fissure.node} · {fissure.enemy}
            </p>
          </div>
          <time dateTime={fissure.expiry} className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {formatTimeLeft(fissure.expiry, now)}
          </time>
        </li>
      ))}
    </ul>
  );
}

export function FissuresSection({ view, now }: SectionProps) {
  const live = view.fissures.filter((fissure) => isLive(fissure.expiry, now));
  const groups: Record<FissureTab, Fissure[]> = {
    normal: live.filter((fissure) => !fissure.steelPath && !fissure.voidStorm),
    steel: live.filter((fissure) => fissure.steelPath && !fissure.voidStorm),
    storm: live.filter((fissure) => fissure.voidStorm),
  };
  const steelUnlocked = view.steelPath?.access.state === "met";
  const [tab, setTab] = useState<FissureTab>(steelUnlocked && groups.steel.length > 0 ? "steel" : "normal");

  return (
    <ActivityCard id="fissures" title="Void Fissures" now={now}>
      <p className="text-xs text-muted-foreground">Open Void Relics here. Each fissure lasts about an hour, then another opens.</p>
      <Tabs value={tab} onValueChange={(value) => setTab(value as FissureTab)} className="gap-3">
        <TabsList>
          <TabsTrigger value="normal">Normal ({groups.normal.length})</TabsTrigger>
          <TabsTrigger value="steel">Steel Path ({groups.steel.length})</TabsTrigger>
          <TabsTrigger value="storm">Void Storms ({groups.storm.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="normal">
          <FissureRows fissures={groups.normal} now={now} />
        </TabsContent>
        <TabsContent value="steel" className="space-y-2">
          {view.steelPath && view.steelPath.access.state !== "met" && (
            <p className="text-xs text-muted-foreground">{view.steelPath.access.label}.</p>
          )}
          <FissureRows fissures={groups.steel} now={now} />
        </TabsContent>
        <TabsContent value="storm">
          <FissureRows fissures={groups.storm} now={now} />
        </TabsContent>
      </Tabs>
    </ActivityCard>
  );
}

export function SortieSection({ view, now }: SectionProps) {
  const sortie = view.sortie;
  return (
    <ActivityCard id="sortie" title={sortie?.boss ? `Sortie · ${sortie.boss}` : "Sortie"} now={now} access={sortie?.access} expiry={sortie?.expiry}>
      {!sortie ? (
        <Empty>No sortie in the latest data.</Empty>
      ) : (
        <ol className="space-y-2">
          {sortie.missions.map((mission, index) => (
            <li key={index} className="space-y-0.5">
              <p className="font-medium">
                {index + 1}. {mission.missionType} <span className="font-normal text-muted-foreground">· {mission.node}</span>
              </p>
              <p className="text-xs text-muted-foreground" title={mission.modifierDescription ?? undefined}>
                {mission.modifier}
              </p>
            </li>
          ))}
        </ol>
      )}
    </ActivityCard>
  );
}

export function ArchonHuntSection({ view, now }: SectionProps) {
  const hunt = view.archonHunt;
  if (hunt?.hidden) {
    return (
      <ActivityCard id="archon-hunt" title="Weekly story activity" now={now} access={hunt.access} expiry={hunt.expiry}>
        <p className="text-muted-foreground">
          Hidden by your spoiler setting. Turn spoilers on in the <Link to="/roadmap" className="text-info hover:underline">Roadmap</Link> focus panel to see it.
        </p>
      </ActivityCard>
    );
  }
  return (
    <ActivityCard id="archon-hunt" title={hunt?.boss ? `Archon Hunt · ${hunt.boss}` : "Archon Hunt"} now={now} access={hunt?.access} expiry={hunt?.expiry}>
      {!hunt ? (
        <Empty>No Archon Hunt in the latest data.</Empty>
      ) : (
        <ol className="space-y-1">
          {hunt.missions.map((mission, index) => (
            <li key={index}>
              {index + 1}. {mission.missionType} <span className="text-muted-foreground">· {mission.node}</span>
            </li>
          ))}
        </ol>
      )}
    </ActivityCard>
  );
}

const CHALLENGE_KIND = { daily: "Daily", weekly: "Weekly", elite: "Elite weekly" } as const;

export function NightwaveSection({ view, now }: SectionProps) {
  const wave = view.nightwave;
  const challenges = wave?.challenges.filter((challenge) => isLive(challenge.expiry, now)) ?? [];
  return (
    <ActivityCard id="nightwave" title={wave?.season ? `Nightwave · season ${wave.season}` : "Nightwave"} now={now} expiry={wave?.expiry}>
      {challenges.length === 0 ? (
        <Empty>No Nightwave challenges in the latest data.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {challenges.map((challenge) => (
            <li key={challenge.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">{challenge.title}</p>
                <p className="text-xs text-muted-foreground">{challenge.description}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs text-muted-foreground tabular-nums">
                <span>
                  {CHALLENGE_KIND[challenge.kind]} · {formatNumber(challenge.reputation)}
                </span>
                <time dateTime={challenge.expiry}>{formatTimeLeft(challenge.expiry, now)}</time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ActivityCard>
  );
}

export function BaroSection({ view, now }: SectionProps) {
  const trader = view.voidTrader;
  return (
    <ActivityCard
      id="baro"
      title={trader?.character ?? "Baro Ki'Teer"}
      now={now}
      expiry={trader ? (trader.active ? trader.expiry : trader.activation) : null}
      timing={trader && !trader.active ? "starts" : "ends"}
    >
      {!trader ? (
        <Empty>No visit in the latest data.</Empty>
      ) : !trader.active ? (
        <p>
          Arrives at <span className="font-medium">{trader.location}</span>. His offers are listed once he is here.
        </p>
      ) : (
        <>
          <p>
            At <span className="font-medium">{trader.location}</span>.
          </p>
          {trader.inventory.length > 0 ? (
            <ul className="max-h-72 divide-y divide-border overflow-y-auto pr-1" aria-label="Baro Ki'Teer offers">
              {trader.inventory.map((item, index) => (
                <li key={`${item.item}-${index}`} className="flex justify-between gap-3 py-1.5">
                  <span className="min-w-0">{item.item}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {[item.ducats !== null ? `${formatNumber(item.ducats)} ducats` : null, item.credits !== null ? `${formatNumber(item.credits)} cr` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>The source has not listed his offers yet.</Empty>
          )}
        </>
      )}
    </ActivityCard>
  );
}

export function SteelPathSection({ view, now }: SectionProps) {
  const steel = view.steelPath;
  return (
    <ActivityCard id="steel-path" title="Steel Path Honors" now={now} access={steel?.access} expiry={steel?.expiry}>
      {!steel?.current ? (
        <Empty>No Steel Path rotation in the latest data.</Empty>
      ) : (
        <>
          <p>
            Teshin&apos;s weekly offer: <span className="font-medium text-primary">{steel.current.name}</span>
            {steel.current.cost !== null && <span className="text-muted-foreground"> · {steel.current.cost} Steel Essence</span>}
          </p>
          {steel.upcoming.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Next weeks: {steel.upcoming.map((reward) => reward.name).join(", ")}.
            </p>
          )}
        </>
      )}
    </ActivityCard>
  );
}

export function CyclesSection({ view, now }: SectionProps) {
  return (
    <ActivityCard id="cycles" title="Open-world cycles" now={now}>
      {view.cycles.length === 0 ? (
        <Empty>No cycle data in the latest data.</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {view.cycles.map((cycle) => {
            const badge = accessBadge(cycle.access);
            return (
              <li key={cycle.id} className="rounded-lg border border-border bg-background/40 p-3">
                <p className="text-xs text-muted-foreground">{cycle.location}</p>
                <p className="stat-value text-xl">{capitalize(cycle.state)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <time dateTime={cycle.expiry}>{formatTimeLeft(cycle.expiry, now)} left</time>
                  {cycle.projected && " · estimated"}
                </p>
                {badge && badge.label !== "Unlocked" && (
                  <p className="mt-1 text-xs text-muted-foreground" title={cycle.access.label}>
                    {cycle.access.label}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </ActivityCard>
  );
}

export function CircuitSection({ view, now }: SectionProps) {
  const circuit = view.circuit;
  return (
    <ActivityCard id="circuit" title="The Circuit" now={now} access={circuit?.access}>
      {!circuit ? (
        <Empty>No Circuit rewards in the latest data.</Empty>
      ) : (
        <dl className="space-y-2">
          <div>
            <dt className="text-xs text-muted-foreground">Warframes this week</dt>
            <dd className="font-medium">{circuit.normal.join(", ") || "Not listed"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Steel Path Circuit: Incarnon Genesis this week</dt>
            <dd className="font-medium">{circuit.steelPath.join(", ") || "Not listed"}</dd>
          </div>
        </dl>
      )}
    </ActivityCard>
  );
}

export function AlertsSection({ view, now }: SectionProps) {
  const alerts = view.alerts.filter((alert) => isLive(alert.expiry, now));
  const events = view.events.filter((event) => isLive(event.expiry, now));
  return (
    <ActivityCard id="alerts" title="Alerts, events and invasions" now={now}>
      {alerts.length === 0 && events.length === 0 && view.invasions.length === 0 && <Empty>Nothing running in the latest data.</Empty>}
      {(alerts.length > 0 || events.length > 0) && (
        <ul className="divide-y divide-border" aria-label="Alerts and events">
          {alerts.map((alert) => (
            <li key={alert.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">{alert.title}</p>
                <p className="text-xs text-muted-foreground">
                  {alert.rewards.join(", ") || "Reward not listed"} · {alert.missionType}, {alert.node}
                  {alert.faction ? ` · ${alert.faction}` : ""}
                </p>
              </div>
              <time dateTime={alert.expiry} className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatTimeLeft(alert.expiry, now)}
              </time>
            </li>
          ))}
          {events.map((event) => (
            <li key={event.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">
                  {event.name} <StatusBadge status="warning" label="Event" />
                </p>
                {event.rewards.length > 0 && <p className="text-xs text-muted-foreground">Rewards: {event.rewards.join(", ")}</p>}
              </div>
              <time dateTime={event.expiry} className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatTimeLeft(event.expiry, now)}
              </time>
            </li>
          ))}
        </ul>
      )}
      {view.invasions.length > 0 && (
        <details className="rounded-lg border border-border p-3">
          <summary className="cursor-pointer font-medium">Invasions ({view.invasions.length})</summary>
          <ul className="mt-2 divide-y divide-border">
            {view.invasions.map((invasion) => (
              <li key={invasion.id} className="py-2">
                <p>
                  {invasion.description} <span className="text-muted-foreground">· {invasion.node}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Attacker: {invasion.attackerRewards.join(", ") || "no reward"} · Defender: {invasion.defenderRewards.join(", ") || "no reward"} ·{" "}
                  progress {invasion.completion}%
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </ActivityCard>
  );
}
