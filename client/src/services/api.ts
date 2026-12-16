import type {
    ApiResponse,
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