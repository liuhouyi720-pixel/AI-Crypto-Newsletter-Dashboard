export type Domain = "AI" | "Crypto";

export interface IntelligenceListItem {
  id: string;
  source: string;
  sourceType: string;
  title: string;
  url: string;
  author?: string;
  domain: Domain;
  rawCategory?: string;
  publishedAt?: string;
  fetchedAt: string;
  oneSentenceSummary?: string;
  whyItMatters?: string;
  importanceScore?: number;
  difficultyScore?: number;
  noveltyScore?: number;
  recommendedAction?: string;
  category?: string;
}

export interface IntelligenceDetail {
  id: string;
  source: string;
  sourceType: string;
  title: string;
  url: string;
  author?: string;
  domain: Domain;
  publishedAt?: string;
  rawContent: string;
  rawSummary?: string;
  analysis: null | {
    model: string;
    domain: Domain;
    category: string;
    oneSentenceSummary: string;
    summary: string;
    whyItMatters: string;
    importanceScore: number;
    difficultyScore: number;
    noveltyScore: number;
    keyTerms: string[];
    keyTermsExplained: Array<{ term: string; explanation: string }>;
    careerSignal: string;
    businessSignal: string;
    investmentSignal: string;
    recommendedAction: string;
    createdAt: string;
  };
}

export interface AnalyticsSummary {
  totalItems: number;
  totalAIItems: number;
  totalCryptoItems: number;
  averageImportanceScore: number;
  categoryCounts: Array<{ category: string; count: number }>;
  topSources: Array<{ source: string; count: number }>;
  recommendedActionCounts: Array<{ recommendedAction: string; count: number }>;
}

export interface OpenAISettings {
  hasApiKey: boolean;
  keySource: "env" | "db" | "none";
  model: string;
}
