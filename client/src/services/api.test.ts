import { describe, expect, it, vi } from "vitest";

import { ApiError, apiGet, apiSend, getDatabaseHealth, getServerHealth } from "./api";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(implementation: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("apiGet", () => {
  it("returns data from a successful envelope", async () => {
    mockFetch(async () => jsonResponse(200, { success: true, data: { value: 1 } }));

    await expect(apiGet("/api/thing")).resolves.toEqual({ value: 1 });
  });

  it("throws an ApiError with the server message, status and issues", async () => {
    mockFetch(async () =>
      jsonResponse(400, {
        success: false,
        message: "Invalid request body",
        errors: [{ path: "accountId", message: "Required" }],
      })
    );

    const error = await apiGet("/api/thing").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: "Invalid request body",
      status: 400,
      issues: [{ path: "accountId", message: "Required" }],
    });
  });

  it("reports network failures in plain language", async () => {
    mockFetch(async () => {
      throw new TypeError("Failed to fetch");
    });

    await expect(apiGet("/api/thing")).rejects.toMatchObject({
      message: "Unable to reach the Origin Companion server",
      status: null,
    });
  });

  it("reports timeouts", async () => {
    mockFetch(async () => {
      throw new DOMException("signal timed out", "TimeoutError");
    });

    await expect(apiGet("/api/thing")).rejects.toThrow(/took too long/);
  });

  it("treats non-JSON 5xx answers (proxy without backend) as server unavailable", async () => {
    mockFetch(async () => new Response("", { status: 500 }));

    await expect(apiGet("/api/thing")).rejects.toThrow("The Origin Companion server is unavailable (HTTP 500)");
  });

  it("rejects non-envelope JSON", async () => {
    mockFetch(async () => jsonResponse(200, { hello: "world" }));

    await expect(apiGet("/api/thing")).rejects.toThrow(/Unexpected response/);
  });

  it("sends an Accept header and a timeout signal", async () => {
    const fetchMock = mockFetch(async () => jsonResponse(200, { success: true, data: 1 }));

    await apiGet("/api/thing");

    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("apiSend", () => {
  it("sends JSON with the given method", async () => {
    const fetchMock = mockFetch(async () => jsonResponse(201, { success: true, data: { id: 1 } }));

    await expect(apiSend("POST", "/api/items", { name: "Rhino" })).resolves.toEqual({ id: 1 });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ name: "Rhino" }));
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });
});

describe("health endpoints", () => {
  it("getServerHealth returns the health data", async () => {
    const data = {
      status: "online",
      application: "ORIGIN COMPANION",
      version: "0.1.0",
      timestamp: "2026-12-19T00:00:00.000Z",
      uptime: 5,
    };
    mockFetch(async () => jsonResponse(200, { success: true, data }));

    await expect(getServerHealth()).resolves.toEqual(data);
  });

  it("getDatabaseHealth treats a 503 offline payload as a valid answer", async () => {
    const data = { status: "offline", provider: "sqlite", latencyMs: null, timestamp: "t" };
    mockFetch(async () =>
      jsonResponse(503, { success: false, message: "Database unavailable", data })
    );

    await expect(getDatabaseHealth()).resolves.toEqual(data);
  });
});
