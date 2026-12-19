import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { z } from "zod";

import { badRequest } from "../utils/http-error.js";
import { toValidationIssues } from "./error-handler.js";

interface ValidationSchemas<TBody, TQuery, TParams> {
    body?: z.ZodType<TBody>;
    query?: z.ZodType<TQuery>;
    params?: z.ZodType<TParams>;
}

export interface Validated<TBody = unknown, TQuery = unknown, TParams = unknown> {
    body: TBody;
    query: TQuery;
    params: TParams;
}

/**
 * Validates body, query and params with Zod. Parsed (and coerced) values are
 * stored on `res.locals.validated`, because Express 5 makes `req.query`
 * read-only. Read them with `getValidated(res)`.
 */
export function validate<TBody = unknown, TQuery = unknown, TParams = unknown>(
    schemas: ValidationSchemas<TBody, TQuery, TParams>
): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
        const validated: Partial<Validated> = {};

        for (const part of ["params", "query", "body"] as const) {
            const schema = schemas[part];
            if (!schema) {
                continue;
            }

            const result = schema.safeParse(req[part]);
            if (!result.success) {
                const label = part === "body" ? "request body" : part === "query" ? "query" : "path";
                next(badRequest(`Invalid ${label}`, toValidationIssues(result.error)));
                return;
            }

            validated[part] = result.data;
        }

        res.locals["validated"] = validated;
        next();
    };
}

export function getValidated<TBody = unknown, TQuery = unknown, TParams = unknown>(
    res: Response
): Validated<TBody, TQuery, TParams> {
    return res.locals["validated"] as Validated<TBody, TQuery, TParams>;
}
