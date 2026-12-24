import type {
    ObjectiveTrack,
    PlannedObjective,
    RoadmapView,
    SessionFocus,
    SessionMinutes,
    SessionPlan,
    SessionSkip,
    SessionStep,
} from "@origin-companion/shared";

export const SESSION_MINUTES = [30, 60, 120, 180] as const satisfies readonly SessionMinutes[];
export const SESSION_FOCUS = ["balanced", "platinum", "mastery", "power", "story", "relaxed"] as const satisfies readonly SessionFocus[];

/** Shortest block worth scheduling. */
export const MIN_STEP_MINUTES = 15;
/** Preferred length of a time-boxed block, so a session is not split into fragments. */
export const PROGRESS_BLOCK_MINUTES = 30;
const MAX_SKIPPED = 5;

const FOCUS_TRACKS: Partial<Record<SessionFocus, { tracks: ObjectiveTrack[]; label: string }>> = {
    mastery: { tracks: ["mastery"], label: "mastery" },
    power: { tracks: ["combat", "endgame"], label: "power" },
    story: { tracks: ["story", "operator"], label: "story" },
};

const roundDown5 = (value: number) => Math.floor(value / 5) * 5;
const roundUp5 = (value: number) => Math.ceil(value / 5) * 5;

export function formatMinutes(minutes: number): string {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Why an objective suits the focus, or null when it does not (balanced and relaxed match nothing). */
export function focusMatch(objective: PlannedObjective, focus: SessionFocus, platinum: Map<string, string>): string | null {
    if (focus === "platinum") return platinum.get(objective.id) ?? null;
    const rule = FOCUS_TRACKS[focus];
    if (!rule || !objective.tracks.some((track) => rule.tracks.includes(track))) return null;
    return `Fits the ${rule.label} focus.`;
}

/** Objectives that cover the same in-game work share a group, so a session never counts that work twice. */
export function workGroup(id: string): string {
    return id === "star-chart-complete" || id.startsWith("region:") ? "star-chart-nodes" : id;
}

export function maxSteps(minutes: SessionMinutes, focus: SessionFocus): number {
    if (focus === "relaxed") return minutes <= 60 ? 1 : 2;
    if (minutes <= 60) return 2;
    return minutes <= 120 ? 3 : 4;
}

export function bufferMinutes(minutes: SessionMinutes, focus: SessionFocus): number {
    return focus === "relaxed" ? roundDown5(minutes * 0.25) : 0;
}

function sessionScore(objective: PlannedObjective, focus: SessionFocus): number {
    const base = objective.score ?? 0;
    if (focus !== "relaxed") return base;
    // Easy, short objectives first; the roadmap score still separates similar ones.
    const ease = objective.drivers.find((driver) => driver.factor === "ease")?.value ?? 0;
    return base * 0.5 + ease * 5;
}

export interface SessionInput {
    roadmap: RoadmapView;
    minutes: SessionMinutes;
    focus: SessionFocus;
    /** Objective id → how it can lead to Platinum. */
    platinum: Map<string, string>;
}

/**
 * Fills a time budget with ready objectives. Requirements come first: an objective whose required
 * objective is not done waits for a later session. Each objective appears once, overlapping work is
 * scheduled once, and the steps never add up to more than the budget.
 */
export function buildSessionPlan({ roadmap, minutes, focus, platinum }: SessionInput): SessionPlan {
    const byId = new Map(roadmap.objectives.map((objective) => [objective.id, objective]));
    const roadmapRank = new Map(
        roadmap.objectives.filter((objective) => objective.status === "actionable").map((objective, index) => [objective.id, index + 1])
    );
    const buffer = bufferMinutes(minutes, focus);
    const limit = maxSteps(minutes, focus);
    const chunk = Math.max(PROGRESS_BLOCK_MINUTES, roundDown5((minutes - buffer) / limit));
    let remaining = minutes - buffer;

    // Hidden story objectives cannot be explained, so they are not scheduled.
    const hidden = roadmap.objectives.filter((objective) => objective.status === "actionable" && objective.masked).length;
    const candidates = roadmap.objectives
        .filter((objective) => objective.status === "actionable" && !objective.masked)
        .map((objective) => {
            const match = focusMatch(objective, focus, platinum);
            return { objective, match, score: sessionScore(objective, focus) };
        })
        // Objectives that match the chosen focus come first, then by score.
        .sort(
            (a, b) =>
                Number(b.match !== null) - Number(a.match !== null) ||
                b.score - a.score ||
                a.objective.id.localeCompare(b.objective.id)
        );

    const steps: SessionStep[] = [];
    const skipped: SessionSkip[] = [];
    const groups = new Map<string, string>();
    const skip = (objective: PlannedObjective, reason: string) => {
        if (skipped.length < MAX_SKIPPED) skipped.push({ objectiveId: objective.id, title: objective.title, reason });
    };

    for (const { objective, match } of candidates) {
        if (steps.length >= limit || remaining < MIN_STEP_MINUTES) break;

        const waiting = objective.requires
            .map((id) => byId.get(id))
            .filter((required): required is PlannedObjective => required !== undefined && required.status !== "completed");
        if (waiting.length > 0) {
            skip(objective, `Needs ${waiting.map((required) => required.title).join(", ")} first.`);
            continue;
        }

        const group = workGroup(objective.id);
        const sameWork = groups.get(group);
        if (sameWork) {
            skip(objective, `Covers the same work as "${sameWork}".`);
            continue;
        }

        const minMinutes = Math.round(objective.effort.minHours * 60);
        const maxMinutes = Math.round(objective.effort.maxHours * 60);
        const fits = maxMinutes <= remaining;
        const allotted = fits ? Math.min(remaining, roundUp5(maxMinutes)) : Math.min(remaining, chunk);
        const range = minMinutes === maxMinutes ? formatMinutes(maxMinutes) : `${formatMinutes(minMinutes)}–${formatMinutes(maxMinutes)}`;

        const reasons: string[] = [];
        if (match) reasons.push(match);
        reasons.push(`Ranked #${roadmapRank.get(objective.id)} of your ready objectives (score ${objective.score}).`);
        reasons.push(fits ? `Fits this session: usually takes ${range}.` : `Takes ${range} in total, so this session makes progress on it.`);
        if (objective.prerequisites.some((condition) => condition.state === "unknown")) {
            reasons.push("Some requirements are unconfirmed; check them before you start.");
        }

        steps.push({
            objectiveId: objective.id,
            title: objective.title,
            tracks: objective.tracks,
            kind: fits ? "complete" : "progress",
            minutes: allotted,
            estimate: { minMinutes, maxMinutes },
            reasons,
            how: objective.how,
            masked: objective.masked,
        });
        groups.set(group, objective.title);
        remaining -= allotted;
    }

    // Leftover time goes to the first time-boxed step. It stays below that objective's estimate, because
    // the objective did not fit in the time that was left when it was scheduled.
    const firstProgress = steps.find((step) => step.kind === "progress");
    if (firstProgress && remaining > 0) {
        firstProgress.minutes += remaining;
        remaining = 0;
    }

    const notes = ["Times are estimates for a typical player, not promises."];
    if (buffer > 0) notes.push(`${formatMinutes(buffer)} is left free for a relaxed pace.`);
    if (focus === "platinum") {
        notes.push("Platinum comes from trading with other players. Check current prices on the Market page; listings change, so nothing here promises Platinum per hour.");
        if (!steps.some((step) => platinum.has(step.objectiveId))) {
            notes.push("None of your ready objectives lead to Platinum right now, so the plan uses your top-ranked objectives.");
        }
    } else if (focus !== "balanced" && focus !== "relaxed" && !candidates.some((candidate) => candidate.match)) {
        notes.push(`None of your ready objectives match the ${focus} focus, so the plan uses your top-ranked objectives.`);
    }
    if (hidden > 0) {
        notes.push(
            `${hidden} hidden story ${hidden === 1 ? "objective was" : "objectives were"} left out. Turn off spoiler protection on the Roadmap to include them.`
        );
    }
    if (!roadmap.sources.profileConnected) notes.push("No account is connected, so your progress is treated as unknown.");
    if (steps.length === 0) notes.push("Nothing fits right now: every objective is done, blocked or needs another one first.");

    return {
        minutes,
        focus,
        steps,
        plannedMinutes: steps.reduce((sum, step) => sum + step.minutes, 0),
        bufferMinutes: buffer,
        skipped,
        notes,
        sources: roadmap.sources,
    };
}
