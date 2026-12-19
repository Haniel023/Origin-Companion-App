import { describe, expect, it, vi } from "vitest";

import { sampleProfileJson, SAMPLE_ACCOUNT_ID } from "../../test/fixtures/profile.js";
import { ProfileSourceError } from "./profile-source.js";
import { createWarframeProfileSource, PROFILE_ENDPOINT } from "./warframe-profile-source.js";

type FetchArgs = Parameters<typeof fetch>;

function sourceWith(responses: Array<Response | Error>) {
    const queue = [...responses];
    const fetchMock = vi.fn(async (..._args: FetchArgs): Promise<Response> => {
        const next = queue.shift();
        if (!next) throw new Error("unexpected request");
        if (next instanceof Error) throw next;
        return next;
    });
    const sleep = vi.fn(async (_ms: number) => {});
    const source = createWarframeProfileSource({
        fetch: fetchMock as unknown as typeof fetch,
        sleep,
        maxBytes: 64 * 1024,
    });
    return { source, fetchMock, sleep };
}

async function failure(promise: Promise<unknown>): Promise<ProfileSourceError> {
    const error = await promise.then(
        () => null,
        (caught: unknown) => caught
    );
    expect(error).toBeInstanceOf(ProfileSourceError);
    return error as ProfileSourceError;
}

describe("Warframe profile source", () => {
    it("requests the fixed endpoint with the account ID and returns the parsed profile", async () => {
        const { source, fetchMock } = sourceWith([
            new Response(sampleProfileJson(), { status: 200, headers: { "Content-Type": "text/html" } }),
        ]);

        const profile = await source.fetchProfile(SAMPLE_ACCOUNT_ID);

        expect(profile.Results[0]?.["DisplayName"]).toBe("SampleTenno");
        const [url, init] = fetchMock.mock.calls[0] ?? [];
        expect(String(url)).toBe(`${PROFILE_ENDPOINT}?playerId=${SAMPLE_ACCOUNT_ID}`);
        expect(init?.redirect).toBe("error");
        expect(init?.signal).toBeInstanceOf(AbortSignal);
        expect(JSON.stringify(init?.headers)).not.toMatch(/cookie/i);
    });

    it("never sends a malformed account ID", async () => {
        const { source, fetchMock } = sourceWith([]);

        await expect(source.fetchProfile("not-an-id")).rejects.toThrow(TypeError);
        await expect(source.fetchProfile(SAMPLE_ACCOUNT_ID.toUpperCase())).rejects.toThrow(TypeError);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("maps 409 with a message to not_found and an empty 409 to throttled", async () => {
        const notFound = sourceWith([new Response("Could not find account", { status: 409 })]);
        expect((await failure(notFound.source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("not_found");

        const throttled = sourceWith([new Response("", { status: 409 })]);
        expect((await failure(throttled.source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("throttled");
    });

    it.each([403, 429])("maps HTTP %i to throttled without retrying", async (status) => {
        const { source, fetchMock } = sourceWith([new Response("", { status })]);

        expect((await failure(source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("throttled");
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("retries a transient failure once, then succeeds", async () => {
        const { source, fetchMock, sleep } = sourceWith([
            new Response("", { status: 503 }),
            new Response(sampleProfileJson(), { status: 200 }),
        ]);

        await expect(source.fetchProfile(SAMPLE_ACCOUNT_ID)).resolves.toBeDefined();
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(sleep).toHaveBeenCalledWith(2_000);
    });

    it("gives up after one retry", async () => {
        const { source, fetchMock } = sourceWith([new TypeError("network down"), new TypeError("network down")]);

        expect((await failure(source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("unavailable");
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("classifies timeouts", async () => {
        const timeout = new DOMException("The operation timed out.", "TimeoutError");
        const { source } = sourceWith([timeout, timeout]);

        expect((await failure(source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("timeout");
    });

    it("does not retry other client errors", async () => {
        const { source, fetchMock } = sourceWith([new Response("", { status: 404 })]);

        expect((await failure(source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("unavailable");
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("refuses oversized responses, declared or streamed", async () => {
        const declared = sourceWith([
            new Response("{}", { status: 200, headers: { "Content-Length": String(10 * 1024 * 1024) } }),
        ]);
        expect((await failure(declared.source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("too_large");

        const streamed = sourceWith([new Response("x".repeat(65 * 1024), { status: 200 })]);
        expect((await failure(streamed.source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("too_large");
    });

    it("reports unreadable bodies as invalid_response", async () => {
        const { source } = sourceWith([new Response("<html>Please wait…</html>", { status: 200 })]);

        expect((await failure(source.fetchProfile(SAMPLE_ACCOUNT_ID))).code).toBe("invalid_response");
    });
});
