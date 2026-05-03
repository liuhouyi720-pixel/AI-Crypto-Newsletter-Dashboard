export type Domain = "AI" | "Crypto";

export type Category =
  | "research"
  | "product"
  | "infra"
  | "market"
  | "regulation"
  | "developer_tool"
  | "other";

export type RecommendedAction =
  | "ignore"
  | "skim"
  | "read_deeply"
  | "save_for_project"
  | "track_over_time";

export interface FetchedItem {
  externalId: string;
  title: string;
  url: string;
  author?: string;
  publishedAt?: string;
  rawContent: string;
  rawSummary?: string;
  sourceName: string;
  domain: Domain;
  rawCategory?: string;
}

export interface AnalysisResult {
  domain: Domain;
  category: Category;
  title: string;
  one_sentence_summary: string;
  summary: string;
  why_it_matters: string;
  importance_score: number;
  difficulty_score: number;
  novelty_score: number;
  key_terms: string[];
  key_terms_explained: Array<{ term: string; explanation: string }>;
  career_signal: string;
  business_signal: string;
  investment_signal: string;
  recommended_action: RecommendedAction;
}

export interface SourceFetchResult {
  items: FetchedItem[];
  errors: string[];
}
