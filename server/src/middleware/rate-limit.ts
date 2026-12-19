import type { RequestHandler } from "express";

import { tooManyRequests } from "../utils/http-error.js";

export interface RateLimitOptions {
    windowMs: number;
    max: number;
    now?: () => number;
}

/**
 * In-memory sliding-window limiter per client address. Enough for a
 * loopback-only personal server; a shared store is needed before scaling out.
 */
export function rateLimit({ windowMs, max, now = Date.now }: RateLimitOptions): RequestHandler {
    const hits = new Map<string, number[]>();

    return (req, _res, next) => {
        const key = req.ip ?? "unknown";
        const time = now();
        const recent = (hits.get(key) ?? []).filter((at) => at > time - windowMs);

        if (recent.length >= max) {
            hits.set(key, recent);
            const oldest = recent[0] ?? time;
            next(tooManyRequests("Too many requests. Wait a moment and try again.", (oldest + windowMs - time) / 1000));
            return;
        }

        recent.push(time);
        hits.set(key, recent);
        next();
    };
}
