/**
 * Recommendation engine and roadmap: deterministic objectives evaluated
 * against account evidence, game data and manual entries.
 */
import type { Evidence } from "./account.js";
import type { ProgressionSources } from "./progression.js";

export type ObjectiveTrack =
    | "story"
    | "star-chart"
    | "combat"
    | "mastery"
    | "factions"
    | "operator"
    | "special-systems"
    | "economy"
    | "endgame";

export type ConditionState = "met" | "unmet" | "unknown";

export interface ConditionResult {
    label: string;
    state: ConditionState;
    evidence: Evidence;
    /** Why the state was chosen, e.g. "MR 6 recorded" or "Not tracked in your quest log". */
    detail: string | null;
    /** Set when the condition is another objective. */
    objectiveId: string | null;
}

export type ObjectiveStatus = "completed" | "actionable" | "blocked" | "dismissed";
export type ManualObjectiveStatus = "complete" | "dismissed";

export interface EffortRange {
    minHours: number;
    maxHours: number;
}

export type ScoreFactor = "impact" | "readiness" | "goal" | "urgency" | "ease";

export interface ScoreDriver {
    factor: ScoreFactor;
    /** Input value, 0–10. */
    value: number;
    weight: number;
    /** value × weight. */
    points: number;
}

export interface ObjectiveAlternative {
    kind: "farm" | "trade" | "other";
    label: string;
    detail: string;
}

export interface ObjectiveSource {
    label: string;
    url: string | null;
}

export interface PlannedObjective {
    id: string;
    tracks: ObjectiveTrack[];
    title: string;
    why: string;
    how: string[];
    status: ObjectiveStatus;
    completion: ConditionResult;
    prerequisites: ConditionResult[];
    /** Checks that would turn unknown requirements into known ones. */
    verification: string[];
    effort: EffortRange;
    /** 0–10. */
    impact: number;
    alternatives: ObjectiveAlternative[];
    /** Objectives this one requires. */
    requires: string[];
    /** Objectives that require this one. */
    unlocks: string[];
    sources: ObjectiveSource[];
    /** 0: none, 1: names story content, 2: reveals story content. */
    spoilerLevel: 0 | 1 | 2;
    /** True when the text is hidden by the spoiler preference. */
    masked: boolean;
    /** 0–100 for actionable objectives; null otherwise. */
    score: number | null;
    drivers: ScoreDriver[];
    /** Plain-language reasons for the score or status. */
    explanation: string[];
    manual: ManualObjectiveStatus | null;
    /** Built from your data (for example a partly finished region) rather than the curated catalog. */
    generated: boolean;
}

export interface TrackSummary {
    track: ObjectiveTrack;
    label: string;
    total: number;
    completed: number;
    actionable: number;
    blocked: number;
    /** Objective ids, requirements before the objectives they unlock. */
    objectives: string[];
}

export interface PlannerPreferences {
    /** Up to three focus tracks, most important first. */
    goals: ObjectiveTrack[];
    hideSpoilers: boolean;
}

export interface VerificationTask {
    label: string;
    action: "quest" | "profile" | "objective";
    key: string | null;
}

export interface RoadmapView {
    sources: ProgressionSources;
    preferences: PlannerPreferences;
    /** Every objective: actionable ones by score, then blocked, completed and dismissed. */
    objectives: PlannedObjective[];
    /** Ids of the top actionable objectives. */
    recommended: string[];
    tracks: TrackSummary[];
    verificationTasks: VerificationTask[];
    weights: Record<ScoreFactor, number>;
}

/** Session planner: a time-boxed plan built from the roadmap. */
export type SessionFocus = "balanced" | "platinum" | "mastery" | "power" | "story" | "relaxed";

export type SessionMinutes = 30 | 60 | 120 | 180;

export interface SessionStep {
    objectiveId: string;
    title: string;
    tracks: ObjectiveTrack[];
    /** "complete": the whole objective fits; "progress": a time-boxed part of a longer one. */
    kind: "complete" | "progress";
    /** Minutes set aside in this session. */
    minutes: number;
    /** The objective's full estimate in minutes, a range. */
    estimate: { minMinutes: number; maxMinutes: number };
    /** Why it was picked, in plain language. */
    reasons: string[];
    how: string[];
    masked: boolean;
}

export interface SessionSkip {
    objectiveId: string;
    title: string;
    reason: string;
}

export interface SessionPlan {
    minutes: SessionMinutes;
    focus: SessionFocus;
    steps: SessionStep[];
    /** Minutes allocated to steps. */
    plannedMinutes: number;
    /** Minutes deliberately left free. */
    bufferMinutes: number;
    /** Highly ranked objectives that were left out, and why. */
    skipped: SessionSkip[];
    notes: string[];
    sources: ProgressionSources;
}
