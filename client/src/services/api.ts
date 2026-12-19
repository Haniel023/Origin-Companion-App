import type {
    ApiResponse,
    DatabaseHealthResponse,
    HealthResponse,
} from "@origin-companion/shared";

export async function getServerHealth(): Promise<HealthResponse>{
    const response = await fetch("/api/health");

    if (!response.ok){
        throw new Error(
            `Server request failed: ${response.status}`
        );
    }

    const result: ApiResponse<HealthResponse> =
    await response.json();

    if(!result.success || !result.data){
        throw new Error(
            result.message || "Invalid server response"
        );
    }

    return result.data;
}

/**
 * Database health. A 503 with an "offline" payload is a valid answer, not an
 * error; only network failures and malformed responses throw.
 */
export async function getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    const response = await fetch("/api/health/database");

    if (!response.ok && response.status !== 503) {
        throw new Error(`Server request failed: ${response.status}`);
    }

    const result: ApiResponse<DatabaseHealthResponse> = await response.json();

    if (!result.data) {
        throw new Error(result.message || "Invalid server response");
    }

    return result.data;
}
