import type { ValidationIssue } from "@origin-companion/shared";

/**
 * An error whose message is safe to show to API clients. Anything else that
 * reaches the error handler is reported as a generic 500.
 */
export class HttpError extends Error {
    readonly status: number;
    readonly issues: ValidationIssue[];
    /** Sent as the Retry-After header (seconds) when set. */
    readonly retryAfterSeconds: number | undefined;

    constructor(
        status: number,
        message: string,
        issues: ValidationIssue[] = [],
        options: { retryAfterSeconds?: number } = {}
    ) {
        super(message);
        this.name = "HttpError";
        this.status = status;
        this.issues = issues;
        this.retryAfterSeconds = options.retryAfterSeconds;
    }
}

export const badRequest = (message: string, issues: ValidationIssue[] = []) =>
    new HttpError(400, message, issues);

export const notFound = (message = "Resource not found") => new HttpError(404, message);

export const conflict = (message: string) => new HttpError(409, message);

export const tooManyRequests = (message: string, retryAfterSeconds?: number) =>
    new HttpError(429, message, [], retryAfterSeconds === undefined ? {} : { retryAfterSeconds });

export const badGateway = (message: string) => new HttpError(502, message);

export const serviceUnavailable = (message: string, retryAfterSeconds?: number) =>
    new HttpError(503, message, [], retryAfterSeconds === undefined ? {} : { retryAfterSeconds });

export const gatewayTimeout = (message: string) => new HttpError(504, message);
