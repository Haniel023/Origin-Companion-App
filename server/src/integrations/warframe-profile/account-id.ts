import { z } from "zod";

/** Warframe account IDs are 24 hexadecimal characters (a MongoDB ObjectId). */
export const ACCOUNT_ID_PATTERN = /^[0-9a-f]{24}$/;

export const accountIdSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(ACCOUNT_ID_PATTERN, "Account ID must be 24 hexadecimal characters (0-9, a-f)");

/** Reads an account ID from `"…"` or `{ "$oid": "…" }`; null when absent or malformed. */
export function readAccountId(value: unknown): string | null {
    const candidate =
        typeof value === "object" && value !== null && "$oid" in value
            ? (value as { $oid: unknown }).$oid
            : value;

    const result = accountIdSchema.safeParse(candidate);
    return result.success ? result.data : null;
}

/** Shows only the first and last four characters, e.g. "0123…4567". */
export function maskAccountId(accountId: string): string {
    return `${accountId.slice(0, 4)}…${accountId.slice(-4)}`;
}
