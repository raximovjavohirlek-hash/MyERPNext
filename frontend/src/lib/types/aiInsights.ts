export type AiInsightLevel = "success" | "warning" | "info";

export interface AiInsightItem {
    type: AiInsightLevel;
    title: string;
    text: string;
}

/** Payload from `/analytics/ai-insights` (or mock) */
export interface AiInsightsPayload {
    summary?: string;
    ai_powered?: boolean;
    insights?: AiInsightItem[];
    recommendations?: string[];
}
