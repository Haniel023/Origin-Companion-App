import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

import type { ApiResponse, ValidationIssue } from "@origin-companion/shared";

import { env } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";

/** Converts Zod issues to a client-safe list (no received values echoed back). */
export function toValidationIssues(error: ZodError): ValidationIssue[] {
    return error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
    }));
}

/** Errors raised by express.json() carry a `type` and an HTTP status. */
interface BodyParserError extends Error {
    type: string;
    status: number;
}

function isBodyParserError(error: unknown): error is BodyParserError {
    return (
        error instanceof Error &&
        typeof (error as Partial<BodyParserError>).type === "string" &&
        typeof (error as Partial<BodyParserError>).status === "number"
    );
}

export const notFoundHandler: RequestHandler = (_req, res) => {
    const body: ApiResponse<never> = { success: false, message: "Endpoint not found" };
    res.status(404).json(body);
};

/**
 * Final error handler: always answers JSON in the ApiResponse shape and never
 * exposes stack traces, file paths or upstream details to the client.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    let status = 500;
    let message = "Internal server error";
    let issues: ValidationIssue[] | undefined;

    if (error instanceof HttpError) {
        status = error.status;
        message = error.message;
        issues = error.issues.length > 0 ? error.issues : undefined;
        if (error.retryAfterSeconds !== undefined) {
            res.setHeader("Retry-After", String(Math.max(1, Math.ceil(error.retryAfterSeconds))));
        }
    } else if (error instanceof ZodError) {
        status = 400;
        message = "Invalid request";
        issues = toValidationIssues(error);
    } else if (isBodyParserError(error)) {
        status = error.status;
        message =
            error.type === "entity.parse.failed"
                ? "Malformed JSON body"
                : error.type === "entity.too.large"
                  ? "Request body too large"
                  : "Invalid request body";
    }

    if (status >= 500 && env.NODE_ENV !== "test") {
        // Log the method, path and error name only: request bodies and query
        // strings may contain account identifiers.
        const name = error instanceof Error ? error.name : typeof error;
        console.error(`[error] ${req.method} ${req.path} -> ${status} (${name})`);
        if (env.NODE_ENV === "development" && error instanceof Error) {
            console.error(error.stack);
        }
    }

    const body: ApiResponse<never> = { success: false, message };
    if (issues) {
        body.errors = issues;
    }

    res.status(status).json(body);
};
