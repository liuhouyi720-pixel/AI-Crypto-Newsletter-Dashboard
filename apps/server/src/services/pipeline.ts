import { prisma } from "../lib/prisma";
import { AnalysisResult, Domain as DomainType, FetchedItem } from "../types/intelligence";
import { buildContentHash } from "./hash";
import { analyzeWithOpenAI } from "./openaiAnalyzer";
import { fetchArxivItems } from "./sources/arxiv";
import { fetchCoinGeckoItems } from "./sources/coingecko";
import { getOpenAISettings } from "./settings";
import { DEFAULT_RSS_SOURCES, fetchRssItems } from "./sources/rss";

const SOURCE_DEFINITIONS: Array<{ name: string; type: string; domain: DomainType; url: string }> = [
  {
    name: "arXiv",
    type: "arxiv",
    domain: "AI",
    url: "https://export.arxiv.org/api/query"
  },
  {
    name: "CoinGecko",
    type: "api",
    domain: "Crypto",
    url: "https://api.coingecko.com/api/v3/coins/markets"
  },
  ...DEFAULT_RSS_SOURCES.map((s) => ({
    name: s.name,
    type: "rss",
    domain: s.domain,
    url: s.url
  }))
];

export interface RunOptions {
  domains: DomainType[];
  limit: number;
}

interface SaveResult {
  insertedCount: number;
  analyzedCount: number;
  errors: string[];
}

const clampLimit = (limit: number): number => {
  if (!Number.isFinite(limit)) return 10;
  return Math.max(1, Math.min(50, Math.floor(limit)));
};

const ensureSources = async (): Promise<Map<string, string>> => {
  const ids = new Map<string, string>();

  for (const source of SOURCE_DEFINITIONS) {
    const upserted = await prisma.source.upsert({
      where: { name: source.name },
      update: {
        type: source.type,
        domain: source.domain,
        url: source.url,
        enabled: true
      },
      create: {
        name: source.name,
        type: source.type,
        domain: source.domain,
        url: source.url,
        enabled: true
      }
    });

    ids.set(source.name, upserted.id);
  }

  return ids;
};

const collectItems = async (domains: DomainType[], limit: number): Promise<{ items: FetchedItem[]; errors: string[] }> => {
  const errors: string[] = [];
  const items: FetchedItem[] = [];
  const effectiveLimit = clampLimit(limit);

  if (domains.includes("AI")) {
    try {
      const arxivItems = await fetchArxivItems(Math.min(10, effectiveLimit));
      items.push(...arxivItems);
    } catch (error) {
      errors.push(`arXiv: ${error instanceof Error ? error.message : "unknown error"}`);
    }

    const aiRssSources = DEFAULT_RSS_SOURCES.filter((s) => s.domain === "AI");
    const rssResult = await fetchRssItems(aiRssSources, effectiveLimit);
    items.push(...rssResult.items);
    errors.push(...rssResult.errors);
  }

  if (domains.includes("Crypto")) {
    try {
      const marketItems = await fetchCoinGeckoItems();
      items.push(...marketItems);
    } catch (error) {
      errors.push(`CoinGecko: ${error instanceof Error ? error.message : "unknown error"}`);
    }

    const cryptoRssSources = DEFAULT_RSS_SOURCES.filter((s) => s.domain === "Crypto");
    const rssResult = await fetchRssItems(cryptoRssSources, effectiveLimit);
    items.push(...rssResult.items);
    errors.push(...rssResult.errors);
  }

  const seen = new Set<string>();
  const deduped = items.filter((item) => {
    const key = `${item.sourceName}|${item.externalId || item.url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  deduped.sort((a, b) => {
    const timeA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const timeB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return timeB - timeA;
  });

  return { items: deduped.slice(0, effectiveLimit), errors };
};

const saveAnalysis = async (itemId: string, model: string, analysis: AnalysisResult) => {
  await prisma.aIAnalysis.upsert({
    where: { itemId },
    update: {
      model,
      domain: analysis.domain,
      category: analysis.category,
      oneSentenceSummary: analysis.one_sentence_summary,
      summary: analysis.summary,
      whyItMatters: analysis.why_it_matters,
      importanceScore: analysis.importance_score,
      difficultyScore: analysis.difficulty_score,
      noveltyScore: analysis.novelty_score,
      keyTermsJson: JSON.stringify(analysis.key_terms),
      keyTermsExplainedJson: JSON.stringify(analysis.key_terms_explained),
      careerSignal: analysis.career_signal,
      businessSignal: analysis.business_signal,
      investmentSignal: analysis.investment_signal,
      recommendedAction: analysis.recommended_action
    },
    create: {
      itemId,
      model,
      domain: analysis.domain,
      category: analysis.category,
      oneSentenceSummary: analysis.one_sentence_summary,
      summary: analysis.summary,
      whyItMatters: analysis.why_it_matters,
      importanceScore: analysis.importance_score,
      difficultyScore: analysis.difficulty_score,
      noveltyScore: analysis.novelty_score,
      keyTermsJson: JSON.stringify(analysis.key_terms),
      keyTermsExplainedJson: JSON.stringify(analysis.key_terms_explained),
      careerSignal: analysis.career_signal,
      businessSignal: analysis.business_signal,
      investmentSignal: analysis.investment_signal,
      recommendedAction: analysis.recommended_action
    }
  });
};

const saveItems = async (
  sourceIds: Map<string, string>,
  fetchedItems: FetchedItem[],
  openAI: { apiKey?: string; model: string }
): Promise<SaveResult> => {
  let analyzedCount = 0;
  let insertedCount = 0;
  const errors: string[] = [];

  for (const raw of fetchedItems) {
    const sourceId = sourceIds.get(raw.sourceName);
    if (!sourceId) {
      errors.push(`Missing source id for ${raw.sourceName}`);
      continue;
    }

    const normalizedUrl = raw.url.trim();
    const externalId = raw.externalId?.trim() || normalizedUrl;
    const contentHash = buildContentHash(raw.title, normalizedUrl, raw.rawContent);

    let item = externalId
      ? await prisma.intelligenceItem.findFirst({
          where: { sourceId, externalId },
          include: { analysis: true }
        })
      : null;

    if (!item) {
      item = await prisma.intelligenceItem.findFirst({
        where: { sourceId, url: normalizedUrl },
        include: { analysis: true }
      });
    }

    const commonData = {
      sourceId,
      externalId,
      title: raw.title,
      url: normalizedUrl,
      author: raw.author,
      domain: raw.domain,
      rawCategory: raw.rawCategory,
      publishedAt: raw.publishedAt ? new Date(raw.publishedAt) : undefined,
      fetchedAt: new Date(),
      rawContent: raw.rawContent,
      rawSummary: raw.rawSummary,
      contentHash
    };

    let previousHash: string | null = item?.contentHash || null;
    if (!item) {
      item = await prisma.intelligenceItem.create({
        data: commonData,
        include: { analysis: true }
      });
      insertedCount += 1;
    } else {
      if (item.contentHash !== contentHash) {
        item = await prisma.intelligenceItem.update({
          where: { id: item.id },
          data: commonData,
          include: { analysis: true }
        });
      } else {
        previousHash = item.contentHash;
      }
    }

    const alreadyAnalyzed = !!item.analysis;
    const hashUnchanged = alreadyAnalyzed && previousHash === contentHash;
    if (hashUnchanged) {
      continue;
    }

    const { analysis, error } = await analyzeWithOpenAI({
      apiKey: openAI.apiKey,
      model: openAI.model,
      title: item.title,
      rawContent: item.rawContent,
      rawSummary: item.rawSummary || undefined,
      domain: (item.domain === "Crypto" ? "Crypto" : "AI") as DomainType,
      sourceName: raw.sourceName,
      url: item.url
    });

    if (error) {
      errors.push(`${raw.title.slice(0, 80)}: ${error}`);
      continue;
    }

    if (analysis) {
      await saveAnalysis(item.id, openAI.model || "gpt-4.1-mini", analysis);
      analyzedCount += 1;
    }
  }

  return { insertedCount, analyzedCount, errors };
};

export const runFetchPipeline = async (options: RunOptions) => {
  const run = await prisma.dailyRun.create({
    data: {
      startedAt: new Date(),
      status: "success"
    }
  });

  try {
    const sourceIds = await ensureSources();
    const collected = await collectItems(options.domains, options.limit);
    const openAI = await getOpenAISettings();
    const saved = await saveItems(sourceIds, collected.items, { apiKey: openAI.apiKey, model: openAI.model });

    const allErrors = [...collected.errors, ...saved.errors];
    const status = allErrors.length > 0 ? "partial" : "success";

    const finished = await prisma.dailyRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        status,
        itemsFetched: collected.items.length,
        itemsAnalyzed: saved.analyzedCount,
        errorMessage: allErrors.length > 0 ? allErrors.join("\n") : null
      }
    });

    return {
      run: finished,
      itemsProcessed: collected.items.length,
      errors: allErrors
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown pipeline failure";
    const finished = await prisma.dailyRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        status: "failed",
        errorMessage: message
      }
    });

    return {
      run: finished,
      itemsProcessed: 0,
      errors: [message]
    };
  }
};
