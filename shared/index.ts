/** A single validation problem, safe to show to the user. */
export interface ValidationIssue {
    /** Dotted path to the offending field, e.g. "body.accountId"; empty for the root. */
    path: string;
    message: string;
}

export interface ApiResponse<T>{
    success: boolean;
    data?: T;
    message?: string;
    /** Present on 400 responses caused by invalid input. */
    errors?: ValidationIssue[];
}

export interface HealthResponse{
    status: "online" | "offline";
    application: string;
    version: string;
    timestamp: string;
    uptime: number;
}

export interface DatabaseHealthResponse {
    status: "online" | "offline";
    provider: "sqlite";
    /** Round-trip time of a trivial query; null when offline. */
    latencyMs: number | null;
    timestamp: string;
}

export type * from "./types/account.js";
export type * from "./types/codex.js";
export type * from "./types/progression.js";
export type * from "./types/planner.js";
export type * from "./types/market.js";
export type * from "./types/world-state.js";
export type * from "./types/inventory.js";
export type * from "./types/backup.js";
