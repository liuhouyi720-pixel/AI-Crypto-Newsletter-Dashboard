import { AnalyticsSummary, IntelligenceDetail, IntelligenceListItem, OpenAISettings } from "./types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json"
    },
    ...init
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return (await response.json()) as T;
}

export const api = {
  fetchNow: (payload: { domains: Array<"AI" | "Crypto">; limit: number }) =>
    request<{ errors: string[] }>("/api/fetch", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getItems: (limit = 20) => request<IntelligenceListItem[]>(`/api/items?limit=${limit}`),

  getItemById: (id: string) => request<IntelligenceDetail>(`/api/items/${id}`),

  getSummary: () => request<AnalyticsSummary>("/api/analytics/summary"),

  getOpenAISettings: () => request<OpenAISettings>("/api/settings/openai"),

  saveOpenAISettings: (payload: { apiKey?: string; model?: string }) =>
    request<OpenAISettings>("/api/settings/openai", {
      method: "POST",
      body: JSON.stringify(payload)
    })
};
