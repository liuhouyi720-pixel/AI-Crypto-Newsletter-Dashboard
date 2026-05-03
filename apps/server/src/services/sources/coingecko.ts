import { FetchedItem } from "../../types/intelligence";

const COINS = ["bitcoin", "ethereum", "solana"] as const;
const SYMBOL_TO_TICKER: Record<string, string> = {
  bitcoin: "BTC",
  ethereum: "ETH",
  solana: "SOL"
};

export const fetchCoinGeckoItems = async (): Promise<FetchedItem[]> => {
  const url =
    "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana&price_change_percentage=24h,7d";
  const response = await fetch(url, {
    headers: { Accept: "application/json" }
  });

  if (!response.ok) {
    throw new Error(`CoinGecko request failed: ${response.status}`);
  }

  const data = (await response.json()) as Array<Record<string, unknown>>;

  return COINS.flatMap((coinId) => {
    const item = data.find((row) => row.id === coinId);
    if (!item) return [];

    const ticker = SYMBOL_TO_TICKER[coinId];
    const currentPrice = Number(item.current_price ?? 0);
    const marketCap = Number(item.market_cap ?? 0);
    const priceChange24h = Number(item.price_change_percentage_24h ?? 0);
    const priceChange7d = Number(item.price_change_percentage_7d_in_currency ?? 0);
    const totalVolume = Number(item.total_volume ?? 0);
    const at = new Date().toISOString();

    return [
      {
        externalId: `coingecko-${coinId}-${at.slice(0, 13)}`,
        title: `${ticker} Market Snapshot`,
        url: `https://www.coingecko.com/en/coins/${coinId}`,
        author: "CoinGecko API",
        publishedAt: at,
        rawContent: `Snapshot for ${ticker}: price=$${currentPrice}, market_cap=$${marketCap}, 24h_change=${priceChange24h}%, 7d_change=${priceChange7d}%, volume=$${totalVolume}.`,
        rawSummary: `Price $${currentPrice}, 24h ${priceChange24h}%`,
        sourceName: "CoinGecko",
        domain: "Crypto",
        rawCategory: "market"
      }
    ];
  });
};
