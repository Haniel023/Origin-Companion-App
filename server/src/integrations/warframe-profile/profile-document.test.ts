import { describe, expect, it } from "vitest";

import { buildSampleProfile, sampleProfileJson, SAMPLE_ACCOUNT_ID } from "../../test/fixtures/profile.js";
import { maskAccountId, readAccountId } from "./account-id.js";
import { parseProfileDocument, ProfileDocumentError } from "./profile-document.js";

function escapeHtml(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

describe("parseProfileDocument", () => {
    it("reads raw JSON, with or without a byte-order mark", () => {
        expect(parseProfileDocument(sampleProfileJson()).Results).toHaveLength(1);
        expect(parseProfileDocument(`﻿  ${sampleProfileJson()}\n`).Results).toHaveLength(1);
    });

    it("reads a page saved from a browser JSON view (HTML-escaped inside <pre>)", () => {
        const html =
            `<html><head><meta name="color-scheme" content="light dark"></head><body>` +
            `<pre style="word-wrap: break-word; white-space: pre-wrap;">${escapeHtml(sampleProfileJson())}</pre>` +
            `</body></html>`;

        const profile = parseProfileDocument(html);

        expect(profile.Results[0]?.["DisplayName"]).toBe("SampleTenno");
    });

    it("reads HTML without a <pre> element and decodes numeric entities", () => {
        const json = sampleProfileJson().replace(/"/g, "&#34;");
        const html = `<!DOCTYPE html><html><body><script>var x = "{}";</script><div>${json}</div></body></html>`;

        expect(parseProfileDocument(html).Results[0]?.["PlayerLevel"]).toBe(12);
    });

    it.each([
        ["empty text", ""],
        ["plain text", "hello"],
        ["malformed JSON", "{ not json"],
        ["JSON without Results", JSON.stringify({ Stats: {} })],
        ["empty Results", JSON.stringify({ Results: [] })],
        ["HTML without JSON", "<html><body>Access denied</body></html>"],
    ])("rejects %s with a readable error", (_label, document) => {
        expect(() => parseProfileDocument(document)).toThrow(ProfileDocumentError);
    });

    it("keeps unknown fields for later normalization", () => {
        const profile = parseProfileDocument(sampleProfileJson());
        expect(profile["TechProjects"]).toEqual([]);
    });
});

describe("account ID helpers", () => {
    it("reads plain and $oid-wrapped IDs, normalizing case", () => {
        expect(readAccountId(SAMPLE_ACCOUNT_ID.toUpperCase())).toBe(SAMPLE_ACCOUNT_ID);
        expect(readAccountId({ $oid: SAMPLE_ACCOUNT_ID })).toBe(SAMPLE_ACCOUNT_ID);
        expect(readAccountId(buildSampleProfile().Results[0]?.AccountId)).toBe(SAMPLE_ACCOUNT_ID);
    });

    it("returns null for missing or malformed IDs", () => {
        expect(readAccountId(undefined)).toBeNull();
        expect(readAccountId("1234")).toBeNull();
        expect(readAccountId({ $oid: "zz23456789abcdef01234567" })).toBeNull();
    });

    it("masks all but the first and last four characters", () => {
        expect(maskAccountId(SAMPLE_ACCOUNT_ID)).toBe("0123…4567");
    });
});
