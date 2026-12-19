import { z } from "zod";

/**
 * Minimal shape of Warframe's profile viewing data. Only the envelope is
 * required here; every field inside `Results[0]` and `Stats` is validated
 * individually by the normalizer, so one unexpected field never rejects the
 * whole profile.
 *
 * Observed structure (community sources, not documented by Digital Extremes):
 * `{ Results: [{ AccountId, DisplayName, PlayerLevel, LoadOutInventory: { XPInfo },
 *   Missions, Affiliations, PlayerSkills, … }], Stats: { … }, … }`
 */
export const rawProfileSchema = z.looseObject({
    Results: z.array(z.record(z.string(), z.unknown())).min(1),
    Stats: z.record(z.string(), z.unknown()).optional(),
});

export type RawProfile = z.infer<typeof rawProfileSchema>;

export class ProfileDocumentError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ProfileDocumentError";
    }
}

const NAMED_ENTITIES: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
};

function decodeHtmlEntities(text: string): string {
    return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
        if (entity[0] === "#") {
            const codePoint =
                entity[1] === "x" || entity[1] === "X"
                    ? Number.parseInt(entity.slice(2), 16)
                    : Number.parseInt(entity.slice(1), 10);

            return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
                ? String.fromCodePoint(codePoint)
                : match;
        }

        return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    });
}

/**
 * Finds the JSON text in a profile document: raw JSON, or a page saved from
 * a browser, which wraps the JSON in HTML (usually a `<pre>` element).
 */
function extractJsonText(document: string): string {
    const text = document.replace(/^﻿/, "").trim();

    if (text.startsWith("{")) {
        return text;
    }

    if (!text.startsWith("<")) {
        throw new ProfileDocumentError("The file is neither JSON nor a saved web page.");
    }

    const pre = /<pre\b[^>]*>([\s\S]*?)<\/pre>/i.exec(text);
    const body = pre?.[1] ?? text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
    const decoded = decodeHtmlEntities(body.replace(/<[^>]*>/g, "")).trim();

    const start = decoded.indexOf("{");
    const end = decoded.lastIndexOf("}");

    if (start === -1 || end <= start) {
        throw new ProfileDocumentError("The saved page does not contain profile JSON.");
    }

    return decoded.slice(start, end + 1);
}

/** Parses a profile document (JSON or browser-saved HTML) and checks its envelope. */
export function parseProfileDocument(document: string): RawProfile {
    let value: unknown;

    try {
        value = JSON.parse(extractJsonText(document));
    } catch (error) {
        if (error instanceof ProfileDocumentError) {
            throw error;
        }
        throw new ProfileDocumentError("The profile JSON is malformed.");
    }

    const result = rawProfileSchema.safeParse(value);

    if (!result.success) {
        throw new ProfileDocumentError(
            "The JSON is not Warframe profile data (expected a non-empty Results list)."
        );
    }

    return result.data;
}
