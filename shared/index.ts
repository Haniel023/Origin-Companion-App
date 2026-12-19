export interface ApiResponse<T>{
    success: boolean;
    data?: T;
    message?: string;
}

export interface HealthResponse{
    status: "online" | "offline";
    application: string;
    version: string;
    timestamp: string;
    uptime: number;
}

export interface DatabaseHealthResponse {
    status: "online" | "offline";
    provider: "sqlite";
    /** Round-trip time of a trivial query; null when offline. */
    latencyMs: number | null;
    timestamp: string;
}
