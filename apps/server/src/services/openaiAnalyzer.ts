import { AnalysisResult, Domain } from "../types/intelligence";

const OPENAI_ENDPOINT = "https://api.openai.com/v1/chat/completions";

const ANALYSIS_SCHEMA = {
  name: "intelligence_analysis",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      domain: { type: "string", enum: ["AI", "Crypto"] },
      category: {
        type: "string",
        enum: ["research", "product", "infra", "market", "regulation", "developer_tool", "other"]
      },
      title: { type: "string" },
      one_sentence_summary: { type: "string" },
      summary: { type: "string" },
      why_it_matters: { type: "string" },
      importance_score: { type: "number", minimum: 1, maximum: 10 },
      difficulty_score: { type: "number", minimum: 1, maximum: 10 },
      novelty_score: { type: "number", minimum: 1, maximum: 10 },
      key_terms: {
        type: "array",
        items: { type: "string" }
      },
      key_terms_explained: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            term: { type: "string" },
            explanation: { type: "string" }
          },
          required: ["term", "explanation"]
        }
      },
      career_signal: { type: "string" },
      business_signal: { type: "string" },
      investment_signal: { type: "string" },
      recommended_action: {
        type: "string",
        enum: ["ignore", "skim", "read_deeply", "save_for_project", "track_over_time"]
      }
    },
    required: [
      "domain",
      "category",
      "title",
      "one_sentence_summary",
      "summary",
      "why_it_matters",
      "importance_score",
      "difficulty_score",
      "novelty_score",
      "key_terms",
      "key_terms_explained",
      "career_signal",
      "business_signal",
      "investment_signal",
      "recommended_action"
    ]
  }
};

const clampScore = (value: number): number => {
  if (!Number.isFinite(value)) return 5;
  return Math.min(10, Math.max(1, Math.round(value)));
};

const sanitizeInvestmentSignal = (value: string): string => {
  const cleaned = value.trim();
  const riskyWords = ["buy", "sell", "long", "short", "entry", "target price", "stop loss"];
  if (riskyWords.some((word) => cleaned.toLowerCase().includes(word))) {
    return "Trend observation only: monitor this development over time and avoid direct trading conclusions.";
  }
  return cleaned;
};

const validateAnalysis = (raw: AnalysisResult, domainHint: Domain, titleHint: string): AnalysisResult => {
  return {
    ...raw,
    domain: raw.domain === "AI" || raw.domain === "Crypto" ? raw.domain : domainHint,
    title: raw.title?.trim() || titleHint,
    one_sentence_summary: raw.one_sentence_summary?.trim() || "No concise summary generated.",
    summary: raw.summary?.trim() || "No summary generated.",
    why_it_matters: raw.why_it_matters?.trim() || "No impact explanation generated.",
    importance_score: clampScore(raw.importance_score),
    difficulty_score: clampScore(raw.difficulty_score),
    novelty_score: clampScore(raw.novelty_score),
    key_terms: Array.isArray(raw.key_terms) ? raw.key_terms.slice(0, 12) : [],
    key_terms_explained: Array.isArray(raw.key_terms_explained)
      ? raw.key_terms_explained.slice(0, 12).map((item) => ({
          term: item?.term?.trim() || "N/A",
          explanation: item?.explanation?.trim() || "N/A"
        }))
      : [],
    career_signal: raw.career_signal?.trim() || "No career signal generated.",
    business_signal: raw.business_signal?.trim() || "No business signal generated.",
    investment_signal: sanitizeInvestmentSignal(raw.investment_signal || "Trend observation only."),
    recommended_action:
      raw.recommended_action &&
      ["ignore", "skim", "read_deeply", "save_for_project", "track_over_time"].includes(raw.recommended_action)
        ? raw.recommended_action
        : "skim"
  };
};

interface AnalyzeInput {
  apiKey?: string;
  model?: string;
  title: string;
  rawContent: string;
  rawSummary?: string;
  domain: Domain;
  sourceName: string;
  url: string;
}

export const analyzeWithOpenAI = async (
  input: AnalyzeInput
): Promise<{ analysis?: AnalysisResult; error?: string }> => {
  if (!input.apiKey) {
    return { error: "OPENAI_API_KEY is missing. Item stored without AI analysis." };
  }

  try {
    const userPrompt = [
      `Source: ${input.sourceName}`,
      `Domain hint: ${input.domain}`,
      `Title: ${input.title}`,
      `URL: ${input.url}`,
      `Summary hint: ${input.rawSummary || "N/A"}`,
      "Content:",
      input.rawContent
    ].join("\n");

    const response = await fetch(OPENAI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.apiKey}`
      },
      body: JSON.stringify({
        model: input.model || "gpt-4.1-mini",
        temperature: 0.2,
        response_format: {
          type: "json_schema",
          json_schema: ANALYSIS_SCHEMA
        },
        messages: [
          {
            role: "system",
            content:
              "You are an intelligence analyst. Return valid JSON only. Use simple, direct English. investment_signal must be trend observation only and must not include buy/sell advice."
          },
          {
            role: "user",
            content: userPrompt
          }
        ]
      })
    });

    if (!response.ok) {
      const body = await response.text();
      return { error: `OpenAI API error ${response.status}: ${body.slice(0, 400)}` };
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return { error: "OpenAI returned empty content." };
    }

    const parsed = JSON.parse(content) as AnalysisResult;
    const validated = validateAnalysis(parsed, input.domain, input.title);
    return { analysis: validated };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unknown OpenAI analysis failure" };
  }
};
