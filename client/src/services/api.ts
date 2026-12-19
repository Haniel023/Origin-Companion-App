import type {
  ApiResponse,
  DatabaseHealthResponse,
  HealthResponse,
  ValidationIssue,
} from "@origin-companion/shared";

const DEFAULT_TIMEOUT_MS = 15_000;

/** An API failure with a message that is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly issues: ValidationIssue[];

  constructor(message: string, status: number | null, issues: ValidationIssue[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
  }
}

function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { success?: unknown }).success === "boolean"
  );
}

interface ApiResult<T> {
  status: number;
  body: ApiResponse<T>;
}

/**
 * Sends a request to the Origin Companion API and parses the ApiResponse
 * envelope. Network failures, timeouts and non-JSON answers become ApiErrors.
 */
export async function requestApi<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: "application/json", ...init.headers },
      signal: init.signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError("The Origin Companion server took too long to respond", null);
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError("Unable to reach the Origin Companion server", null);
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch {
    body = undefined;
  }

  if (!isApiResponse(body)) {
    // The Vite proxy answers 5xx without a JSON body when the API is down.
    throw new ApiError(
      response.status >= 500
        ? `The Origin Companion server is unavailable (HTTP ${response.status})`
        : `Unexpected response from the server (HTTP ${response.status})`,
      response.status
    );
  }

  return { status: response.status, body: body as ApiResponse<T> };
}

function toApiError<T>({ status, body }: ApiResult<T>): ApiError {
  return new ApiError(body.message ?? `Request failed (HTTP ${status})`, status, body.errors ?? []);
}

function unwrap<T>(result: ApiResult<T>): T {
  if (result.status >= 400 || !result.body.success || result.body.data === undefined) {
    throw toApiError(result);
  }

  return result.body.data;
}

/** GET returning `data`, or throwing an ApiError for any unsuccessful answer. */
export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return unwrap(await requestApi<T>(path, init));
}

/** Sends JSON with the given method and returns `data`. */
export async function apiSend<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  payload?: unknown,
  init?: RequestInit
): Promise<T> {
  const result = await requestApi<T>(path, {
    ...init,
    method,
    headers: payload === undefined ? init?.headers : { "Content-Type": "application/json", ...init?.headers },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });

  return unwrap(result);
}

/** POSTs a plain-text body (for example the contents of a file) and returns `data`. */
export async function apiSendText<T>(path: string, text: string, init?: RequestInit): Promise<T> {
  const result = await requestApi<T>(path, {
    ...init,
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8", ...init?.headers },
    body: text,
  });

  return unwrap(result);
}

export function getServerHealth(): Promise<HealthResponse> {
  return apiGet<HealthResponse>("/api/health");
}

/**
 * Database health. A 503 with an "offline" payload is a valid answer, not an
 * error; only network failures and malformed responses throw.
 */
export async function getDatabaseHealth(): Promise<DatabaseHealthResponse> {
  const result = await requestApi<DatabaseHealthResponse>("/api/health/database");

  if (result.body.data === undefined) {
    throw toApiError(result);
  }

  return result.body.data;
}
