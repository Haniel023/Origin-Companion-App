import type { NextFunction, Request, RequestHandler, Response } from "express";

import { HttpError } from "../utils/http-error.js";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function hostnameOf(host: string): string {
    // "[::1]:3001" keeps its brackets; "localhost:3001" loses the port.
    const match = /^(\[[^\]]+\]|[^:]+)(?::\d+)?$/.exec(host.trim().toLowerCase());
    return match?.[1] ?? "";
}

/**
 * Answers only requests addressed to this computer by name. A web page that points its own
 * domain at 127.0.0.1 (DNS rebinding) sends its own Host header and is refused.
 */
export function requireLoopbackHost(): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction) => {
        const host = req.headers.host;
        if (!host || !LOOPBACK_HOSTS.has(hostnameOf(host))) {
            next(new HttpError(403, "This server only answers requests for localhost."));
            return;
        }
        next();
    };
}

/** The given URLs as origins, plus the same port on the other loopback names. */
export function allowedOrigins(urls: string[]): Set<string> {
    const origins = new Set<string>();
    for (const value of urls) {
        const url = new URL(value);
        origins.add(url.origin);
        if (LOOPBACK_HOSTS.has(url.hostname)) {
            for (const name of ["localhost", "127.0.0.1", "[::1]"]) {
                origins.add(`${url.protocol}//${name}${url.port ? `:${url.port}` : ""}`);
            }
        }
    }
    return origins;
}

/**
 * Refuses changes sent by pages on other sites. Browsers always send Origin with cross-site
 * POST/PUT/DELETE requests, including "simple" text/plain ones that skip the CORS preflight.
 * Requests without Origin (curl, tests) come from local programs, not from web pages.
 */
export function rejectCrossSiteWrites(origins: Set<string>): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction) => {
        const origin = req.headers.origin;
        if (UNSAFE_METHODS.has(req.method) && origin !== undefined && !origins.has(origin)) {
            next(new HttpError(403, "Changes are only accepted from the Origin Companion app."));
            return;
        }
        next();
    };
}
