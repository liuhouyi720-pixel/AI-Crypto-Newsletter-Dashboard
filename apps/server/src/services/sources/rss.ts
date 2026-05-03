import Parser from "rss-parser";
import { Domain, FetchedItem } from "../../types/intelligence";

const parser = new Parser({ timeout: 10_000 });

export interface RssSourceConfig {
  name: string;
  url: string;
  domain: Domain;
  rawCategory?: string;
}

export const DEFAULT_RSS_SOURCES: RssSourceConfig[] = [
  {
    name: "OpenAI Blog",
    url: "https://openai.com/blog/rss.xml",
    domain: "AI",
    rawCategory: "product"
  },
  {
    name: "Anthropic News",
    url: "https://www.anthropic.com/news/rss.xml",
    domain: "AI",
    rawCategory: "product"
  },
  {
    name: "Google DeepMind Blog",
    url: "https://deepmind.google/blog/rss.xml",
    domain: "AI",
    rawCategory: "research"
  },
  {
    name: "Ethereum Foundation Blog",
    url: "https://blog.ethereum.org/feed.xml",
    domain: "Crypto",
    rawCategory: "infra"
  }
];

const clean = (value?: string): string => (value || "").replace(/\s+/g, " ").trim();

export const fetchRssItems = async (
  sources: RssSourceConfig[],
  limit: number
): Promise<{ items: FetchedItem[]; errors: string[] }> => {
  const perSource = Math.max(1, Math.ceil(limit / Math.max(1, sources.length)));
  const items: FetchedItem[] = [];
  const errors: string[] = [];

  for (const source of sources) {
    try {
      const feed = await parser.parseURL(source.url);
      const sliced = (feed.items || []).slice(0, perSource);

      for (const entry of sliced) {
        const fallbackUrl = entry.link || source.url;
        const externalId = clean(entry.id) || fallbackUrl;
        const summary = clean(entry.contentSnippet || entry.summary || entry.content);

        items.push({
          externalId,
          title: clean(entry.title) || `${source.name} update`,
          url: fallbackUrl,
          author: clean((entry as any).creator || entry.author) || source.name,
          publishedAt: entry.isoDate || entry.pubDate,
          rawContent: summary || clean(entry.title) || `${source.name} update`,
          rawSummary: summary || undefined,
          sourceName: source.name,
          domain: source.domain,
          rawCategory: source.rawCategory
        });

        if (items.length >= limit) {
          return { items, errors };
        }
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown RSS error";
      errors.push(`${source.name}: ${reason}`);
    }
  }

  return { items: items.slice(0, limit), errors };
};
