import type { SyncErrorCode } from "@origin-companion/shared";

import type { RawProfile } from "./profile-document.js";

/** A replaceable source of live profile data. */
export interface ProfileSource {
    /** Fetches the public profile for a validated, lowercase account ID. */
    fetchProfile(accountId: string): Promise<RawProfile>;
}

/** A failed live request, classified without upstream details. */
export class ProfileSourceError extends Error {
    readonly code: SyncErrorCode;
    /** True for failures worth one more attempt (network, timeout, 5xx). */
    readonly retryable: boolean;

    constructor(code: SyncErrorCode, message: string, retryable = false) {
        super(message);
        this.name = "ProfileSourceError";
        this.code = code;
        this.retryable = retryable;
    }
}
