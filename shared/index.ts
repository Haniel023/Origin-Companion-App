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