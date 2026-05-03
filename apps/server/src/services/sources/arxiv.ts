import Parser from "rss-parser";
import { FetchedItem } from "../../types/intelligence";

const parser = new Parser({ timeout: 10_000 });

const ARXIV_QUERIES = [
  "artificial intelligence",
  "machine learning",
  "large language models",
  "agents",
  "multimodal",
  "retrieval augmented generation"
];

const normalizeId = (id: string | undefined, link: string, title: string): string => {
  if (id && id.trim().length > 0) {
    return id.trim();
  }
  return `${link}::${title}`;
};

const sanitizeText = (value?: string): string => {
  return (value || "").replace(/\s+/g, " ").trim();
};

export const fetchArxivItems = async (limit: number): Promise<FetchedItem[]> => {
  const perQuery = Math.max(1, Math.ceil(limit / ARXIV_QUERIES.length));
  const collected: FetchedItem[] = [];
  const seen = new Set<string>();

  for (const q of ARXIV_QUERIES) {
    const search = encodeURIComponent(`all:${q}`);
    const url = `https://export.arxiv.org/api/query?search_query=${search}&sortBy=submittedDate&sortOrder=descending&start=0&max_results=${perQuery}`;

    try {
      const feed = await parser.parseURL(url);
      for (const entry of feed.items ?? []) {
        const externalId = normalizeId(entry.id, entry.link || "", entry.title || "Untitled");
        if (seen.has(externalId)) {
          continue;
        }
        seen.add(externalId);

        const title = sanitizeText(entry.title) || "Untitled arXiv paper";
        const rawSummary = sanitizeText(entry.contentSnippet || entry.content || entry.summary);
        const author = Array.isArray((entry as any).creator)
          ? (entry as any).creator.join(", ")
          : sanitizeText((entry as any).creator || entry.author);

        collected.push({
          externalId,
          title,
          url: entry.link || `https://arxiv.org/abs/${externalId}`,
          author: author || undefined,
          publishedAt: entry.isoDate || entry.pubDate,
          rawContent: rawSummary || title,
          rawSummary: rawSummary || undefined,
          sourceName: "arXiv",
          domain: "AI",
          rawCategory: "research"
        });

        if (collected.length >= limit) {
          return collected;
        }
      }
    } catch {
      // arXiv API failures are handled at pipeline level by partial results.
      continue;
    }
  }

  return collected.slice(0, limit);
};
