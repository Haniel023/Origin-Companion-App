import { vi } from "vitest";

export interface MockRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: string | null;
  headers: Headers;
}

type MockReply = { status?: number; body: unknown } | Error;
type Handler = (request: MockRequest) => MockReply | Promise<MockReply>;

const HEALTH = {
  status: "online",
  application: "ORIGIN COMPANION",
  version: "0.1.0",
  timestamp: "2026-12-19T00:00:00.000Z",
  uptime: 1,
};

/**
 * Stubs `fetch` with a tiny router keyed by "METHOD /path". Health endpoints
 * answer online by default; unmatched requests fail loudly with a 599.
 */
export function mockApi(handlers: Record<string, Handler> = {}) {
  const requests: MockRequest[] = [];

  const routes: Record<string, Handler> = {
    "GET /api/health": () => ({ body: { success: true, data: HEALTH } }),
    "GET /api/health/database": () => ({
      body: { success: true, data: { status: "online", provider: "sqlite", latencyMs: 1, timestamp: HEALTH.timestamp } },
    }),
    ...handlers,
  };

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), "http://localhost");
    const request: MockRequest = {
      method: (init.method ?? "GET").toUpperCase(),
      path: url.pathname,
      query: url.searchParams,
      body: typeof init.body === "string" ? init.body : null,
      headers: new Headers(init.headers),
    };
    requests.push(request);

    const handler = routes[`${request.method} ${request.path}`];
    const reply: MockReply = handler
      ? await handler(request)
      : { status: 599, body: { success: false, message: `Unmocked ${request.method} ${request.path}` } };

    if (reply instanceof Error) throw reply;

    return new Response(JSON.stringify(reply.body), {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });

  vi.stubGlobal("fetch", fetchMock);

  return {
    requests,
    /** Requests other than health polling. */
    calls: () => requests.filter((request) => !request.path.startsWith("/api/health")),
  };
}

export const ok = (data: unknown, status = 200) => ({ status, body: { success: true, data } });
export const fail = (status: number, message: string) => ({ status, body: { success: false, message } });
