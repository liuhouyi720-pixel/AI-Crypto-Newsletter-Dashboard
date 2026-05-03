import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { runFetchPipeline } from "../services/pipeline";
import { getOpenAISettings, saveOpenAISettings } from "../services/settings";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const fetchSchema = z.object({
  domains: z.array(z.enum(["AI", "Crypto"])).min(1).default(["AI", "Crypto"]),
  limit: z.number().int().min(1).max(50).default(10)
});

apiRouter.post("/fetch", async (req, res, next) => {
  try {
    const parsed = fetchSchema.parse({
      domains: req.body?.domains ?? ["AI", "Crypto"],
      limit: Number(req.body?.limit ?? 10)
    });

    const result = await runFetchPipeline(parsed);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

const openAISettingsSchema = z.object({
  apiKey: z.string().optional(),
  model: z.string().optional()
});

apiRouter.get("/settings/openai", async (_req, res, next) => {
  try {
    const settings = await getOpenAISettings();
    res.json({
      hasApiKey: settings.hasApiKey,
      keySource: settings.keySource,
      model: settings.model
    });
  } catch (error) {
    next(error);
  }
});

apiRouter.post("/settings/openai", async (req, res, next) => {
  try {
    const parsed = openAISettingsSchema.parse({
      apiKey: req.body?.apiKey,
      model: req.body?.model
    });
    const settings = await saveOpenAISettings(parsed);
    res.json({
      hasApiKey: settings.hasApiKey,
      keySource: settings.keySource,
      model: settings.model
    });
  } catch (error) {
    next(error);
  }
});

const itemsQuerySchema = z.object({
  domain: z.enum(["AI", "Crypto"]).optional(),
  category: z
    .enum(["research", "product", "infra", "market", "regulation", "developer_tool", "other"])
    .optional(),
  source: z.string().min(1).optional(),
  minImportance: z.coerce.number().min(1).max(10).optional(),
  recommendedAction: z
    .enum(["ignore", "skim", "read_deeply", "save_for_project", "track_over_time"])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

apiRouter.get("/items", async (req, res, next) => {
  try {
    const q = itemsQuerySchema.parse(req.query);
    const analysisWhere: Record<string, unknown> = {};
    if (q.category) analysisWhere.category = q.category;
    if (q.recommendedAction) analysisWhere.recommendedAction = q.recommendedAction;
    if (q.minImportance) analysisWhere.importanceScore = { gte: q.minImportance };
    const hasAnalysisFilter = Object.keys(analysisWhere).length > 0;

    const where = {
      domain: q.domain,
      source: q.source
        ? {
            name: {
              contains: q.source
            }
          }
        : undefined,
      analysis: hasAnalysisFilter ? analysisWhere : undefined
    };

    const items = await prisma.intelligenceItem.findMany({
      where: where as any,
      include: {
        source: true,
        analysis: true
      },
      orderBy: [{ publishedAt: "desc" }, { fetchedAt: "desc" }],
      take: q.limit
    });

    res.json(
      items.map((item: any) => ({
        id: item.id,
        source: item.source.name,
        sourceType: item.source.type,
        title: item.title,
        url: item.url,
        author: item.author,
        domain: item.domain,
        rawCategory: item.rawCategory,
        publishedAt: item.publishedAt,
        fetchedAt: item.fetchedAt,
        oneSentenceSummary: item.analysis?.oneSentenceSummary || null,
        whyItMatters: item.analysis?.whyItMatters || null,
        importanceScore: item.analysis?.importanceScore || null,
        difficultyScore: item.analysis?.difficultyScore || null,
        noveltyScore: item.analysis?.noveltyScore || null,
        recommendedAction: item.analysis?.recommendedAction || null,
        category: item.analysis?.category || null
      }))
    );
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/items/:id", async (req, res, next) => {
  try {
    const id = req.params.id;

    const item = await prisma.intelligenceItem.findUnique({
      where: { id },
      include: {
        source: true,
        analysis: true
      }
    });

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    let keyTerms: string[] = [];
    let keyTermsExplained: Array<{ term: string; explanation: string }> = [];
    if (item.analysis) {
      try {
        keyTerms = JSON.parse(item.analysis.keyTermsJson);
        keyTermsExplained = JSON.parse(item.analysis.keyTermsExplainedJson);
      } catch {
        keyTerms = [];
        keyTermsExplained = [];
      }
    }

    res.json({
      id: item.id,
      source: item.source.name,
      sourceType: item.source.type,
      title: item.title,
      url: item.url,
      author: item.author,
      domain: item.domain,
      rawCategory: item.rawCategory,
      publishedAt: item.publishedAt,
      fetchedAt: item.fetchedAt,
      rawContent: item.rawContent,
      rawSummary: item.rawSummary,
      analysis: item.analysis
        ? {
            model: item.analysis.model,
            domain: item.analysis.domain,
            category: item.analysis.category,
            oneSentenceSummary: item.analysis.oneSentenceSummary,
            summary: item.analysis.summary,
            whyItMatters: item.analysis.whyItMatters,
            importanceScore: item.analysis.importanceScore,
            difficultyScore: item.analysis.difficultyScore,
            noveltyScore: item.analysis.noveltyScore,
            keyTerms,
            keyTermsExplained,
            careerSignal: item.analysis.careerSignal,
            businessSignal: item.analysis.businessSignal,
            investmentSignal: item.analysis.investmentSignal,
            recommendedAction: item.analysis.recommendedAction,
            createdAt: item.analysis.createdAt
          }
        : null
    });
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/analytics/summary", async (_req, res, next) => {
  try {
    const [
      totalItems,
      totalAIItems,
      totalCryptoItems,
      avgImportance,
      categoryCounts,
      topSources,
      recommendedActionCounts
    ] = await Promise.all([
      prisma.intelligenceItem.count(),
      prisma.intelligenceItem.count({ where: { domain: "AI" } }),
      prisma.intelligenceItem.count({ where: { domain: "Crypto" } }),
      prisma.aIAnalysis.aggregate({ _avg: { importanceScore: true } }),
      prisma.aIAnalysis.groupBy({ by: ["category"], _count: { category: true } }),
      prisma.intelligenceItem.groupBy({ by: ["sourceId"], _count: { sourceId: true }, orderBy: { _count: { sourceId: "desc" } }, take: 5 }),
      prisma.aIAnalysis.groupBy({ by: ["recommendedAction"], _count: { recommendedAction: true } })
    ]);

    const sourceIds = topSources.map((row: any) => row.sourceId);
    const sources = await prisma.source.findMany({ where: { id: { in: sourceIds } } });
    const sourceNameMap = new Map(sources.map((s: any) => [s.id, s.name]));

    res.json({
      totalItems,
      totalAIItems,
      totalCryptoItems,
      averageImportanceScore: avgImportance._avg.importanceScore ?? 0,
      categoryCounts: categoryCounts.map((row: any) => ({ category: row.category, count: row._count.category })),
      topSources: topSources.map((row: any) => ({ source: sourceNameMap.get(row.sourceId) || row.sourceId, count: row._count.sourceId })),
      recommendedActionCounts: recommendedActionCounts.map((row: any) => ({
        recommendedAction: row.recommendedAction,
        count: row._count.recommendedAction
      }))
    });
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/analytics/trends", async (_req, res, next) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [dailyRows, domainDistribution, categoryDistribution] = await Promise.all([
      prisma.$queryRaw<Array<{ day: string; itemCount: number; avgImportance: number | null }>>`
        SELECT
          DATE(i.publishedAt) as day,
          COUNT(i.id) as itemCount,
          AVG(a.importanceScore) as avgImportance
        FROM IntelligenceItem i
        LEFT JOIN AIAnalysis a ON a.itemId = i.id
        WHERE i.publishedAt >= ${thirtyDaysAgo}
        GROUP BY DATE(i.publishedAt)
        ORDER BY DATE(i.publishedAt) ASC
      `,
      prisma.intelligenceItem.groupBy({
        by: ["domain"],
        where: { publishedAt: { gte: thirtyDaysAgo } },
        _count: { domain: true }
      }),
      prisma.aIAnalysis.groupBy({
        by: ["category"],
        where: {
          item: {
            publishedAt: {
              gte: thirtyDaysAgo
            }
          }
        },
        _count: { category: true }
      })
    ]);

    res.json({
      daily: dailyRows.map((row: any) => ({
        day: row.day,
        itemCount: Number(row.itemCount),
        avgImportance: row.avgImportance ? Number(row.avgImportance) : 0
      })),
      domainDistribution: domainDistribution.map((row: any) => ({ domain: row.domain, count: row._count.domain })),
      categoryDistribution: categoryDistribution.map((row: any) => ({ category: row.category, count: row._count.category }))
    });
  } catch (error) {
    next(error);
  }
});
