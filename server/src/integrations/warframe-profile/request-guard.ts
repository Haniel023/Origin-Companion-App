import { z } from "zod";

import type { AppSettingRepository } from "../../repositories/app-setting.repository.js";

/**
 * Limits live profile requests across connects and syncs, persisted in the
 * database so restarts do not reset it. Protects the player's network from
 * being blocked by the upstream service.
 */
export interface RequestGuardPolicy {
    /** Requests allowed in any rolling hour. */
    maxPerHour: number;
    /** Minimum gap between two requests. */
    minIntervalMs: number;
    /** Pause after the upstream service signals throttling. */
    throttlePauseMs: number;
}

export const DEFAULT_GUARD_POLICY: RequestGuardPolicy = {
    maxPerHour: 4,
    minIntervalMs: 60_000,
    throttlePauseMs: 6 * 60 * 60 * 1000,
};

const GUARD_KEY = "profile-source.guard";
const HOUR_MS = 60 * 60 * 1000;

const guardStateSchema = z.object({
    requests: z.array(z.iso.datetime()),
    pausedUntil: z.iso.datetime().nullable(),
});

type GuardState = z.infer<typeof guardStateSchema>;

export type GuardDecision =
    | { allowed: true }
    | { allowed: false; reason: "paused" | "rate"; retryAt: Date };

export interface RequestGuard {
    /** When the next request would be allowed; null if allowed now. */
    nextAllowedAt(): Promise<Date | null>;
    /** Checks the limits and, if allowed, records a request. */
    acquire(): Promise<GuardDecision>;
    /**
     * Pauses all requests after the upstream service signalled throttling.
     * History is deliberately kept when an account is disconnected.
     */
    pause(): Promise<Date>;
}

export function createRequestGuard(
    settings: AppSettingRepository,
    now: () => Date = () => new Date(),
    policy: RequestGuardPolicy = DEFAULT_GUARD_POLICY
): RequestGuard {
    async function load(): Promise<GuardState> {
        return (await settings.get(GUARD_KEY, guardStateSchema)) ?? { requests: [], pausedUntil: null };
    }

    function evaluate(state: GuardState, at: Date): GuardDecision {
        const time = at.getTime();

        if (state.pausedUntil && Date.parse(state.pausedUntil) > time) {
            return { allowed: false, reason: "paused", retryAt: new Date(state.pausedUntil) };
        }

        const recent = state.requests
            .map((value) => Date.parse(value))
            .filter((value) => value > time - HOUR_MS)
            .sort((a, b) => a - b);

        const last = recent.at(-1);
        const candidates: number[] = [];

        if (last !== undefined && time - last < policy.minIntervalMs) {
            candidates.push(last + policy.minIntervalMs);
        }

        if (recent.length >= policy.maxPerHour) {
            const oldestCounted = recent[recent.length - policy.maxPerHour];
            if (oldestCounted !== undefined) {
                candidates.push(oldestCounted + HOUR_MS);
            }
        }

        if (candidates.length === 0) {
            return { allowed: true };
        }

        return { allowed: false, reason: "rate", retryAt: new Date(Math.max(...candidates)) };
    }

    return {
        async nextAllowedAt() {
            const decision = evaluate(await load(), now());
            return decision.allowed ? null : decision.retryAt;
        },

        async acquire() {
            const at = now();
            const state = await load();
            const decision = evaluate(state, at);

            if (decision.allowed) {
                const cutoff = at.getTime() - HOUR_MS;
                await settings.set(GUARD_KEY, {
                    requests: [
                        ...state.requests.filter((value) => Date.parse(value) > cutoff),
                        at.toISOString(),
                    ],
                    pausedUntil: state.pausedUntil,
                } satisfies GuardState);
            }

            return decision;
        },

        async pause() {
            const state = await load();
            const until = new Date(now().getTime() + policy.throttlePauseMs);
            await settings.set(GUARD_KEY, { ...state, pausedUntil: until.toISOString() } satisfies GuardState);
            return until;
        },
    };
}
