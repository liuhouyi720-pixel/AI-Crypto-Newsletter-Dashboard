import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { AnalyticsSummary, IntelligenceDetail, IntelligenceListItem, OpenAISettings } from "./types";

type FetchState = "idle" | "loading" | "success" | "error";

const scoreClass = (score?: number) => {
  if (!score) return "text-slate-500";
  if (score >= 8) return "text-emerald-700";
  if (score >= 5) return "text-amber-700";
  return "text-rose-700";
};

function App() {
  const [domains, setDomains] = useState<Array<"AI" | "Crypto">>(["AI", "Crypto"]);
  const [limit, setLimit] = useState(10);
  const [fetchState, setFetchState] = useState<FetchState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<IntelligenceListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<IntelligenceDetail | null>(null);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);

  const [openAISettings, setOpenAISettings] = useState<OpenAISettings | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("gpt-4.1-mini");
  const [settingsState, setSettingsState] = useState<FetchState>("idle");
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);

  const selectedItem = useMemo(() => items.find((item) => item.id === selectedId), [items, selectedId]);

  const refreshAll = async () => {
    const [itemsData, summaryData, settingsData] = await Promise.all([
      api.getItems(30),
      api.getSummary(),
      api.getOpenAISettings()
    ]);
    setItems(itemsData);
    setSummary(summaryData);
    setOpenAISettings(settingsData);
    setModelInput(settingsData.model || "gpt-4.1-mini");

    if (itemsData.length > 0 && !selectedId) {
      setSelectedId(itemsData[0].id);
    }
  };

  useEffect(() => {
    refreshAll().catch((err) => setError(err instanceof Error ? err.message : "Failed to load data"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api.getItemById(selectedId)
      .then(setDetail)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load item detail"));
  }, [selectedId]);

  const toggleDomain = (domain: "AI" | "Crypto") => {
    setDomains((prev) => {
      if (prev.includes(domain)) {
        const next = prev.filter((d) => d !== domain);
        return next.length > 0 ? next : prev;
      }
      return [...prev, domain];
    });
  };

  const runFetch = async () => {
    try {
      setError(null);
      setFetchState("loading");
      const result = await api.fetchNow({ domains, limit });
      if (result.errors.length > 0) {
        setError(result.errors.slice(0, 2).join(" | "));
      }
      await refreshAll();
      setFetchState("success");
    } catch (err) {
      setFetchState("error");
      setError(err instanceof Error ? err.message : "Fetch failed");
    }
  };

  const saveSettings = async () => {
    try {
      setSettingsState("loading");
      setSettingsMessage(null);

      const payload = {
        apiKey: apiKeyInput.trim().length > 0 ? apiKeyInput.trim() : undefined,
        model: modelInput.trim().length > 0 ? modelInput.trim() : undefined
      };

      const settings = await api.saveOpenAISettings(payload);
      setOpenAISettings(settings);
      setApiKeyInput("");
      setSettingsState("success");
      setSettingsMessage("OpenAI settings saved.");
    } catch (err) {
      setSettingsState("error");
      setSettingsMessage(err instanceof Error ? err.message : "Failed to save settings.");
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8fbff,_#f3f6fa_55%)] px-4 py-8 text-ink-950">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <header className="panel p-6">
          <h1 className="text-3xl font-semibold tracking-tight">Personal Intelligence Hub</h1>
          <p className="mt-2 text-sm text-slate-600">AI &amp; Crypto signals, explained and stored for analysis</p>
        </header>

        <section className="panel">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Control Panel</h2>
              <div className="flex items-center gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={domains.includes("AI")} onChange={() => toggleDomain("AI")} />
                  AI
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={domains.includes("Crypto")}
                    onChange={() => toggleDomain("Crypto")}
                  />
                  Crypto
                </label>
                <label className="flex items-center gap-2">
                  Limit
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="w-20 rounded-md border border-slate-300 px-2 py-1"
                    value={limit}
                    onChange={(e) => setLimit(Number(e.target.value || 10))}
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                className="rounded-lg bg-accent-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
                onClick={runFetch}
                disabled={fetchState === "loading"}
              >
                {fetchState === "loading" ? "Fetching..." : "Fetch Today's Intelligence"}
              </button>
              <span className="text-sm text-slate-600">Status: {fetchState}</span>
            </div>
          </div>
          {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
        </section>

        <section className="panel">
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold">OpenAI Settings</h2>
              <p className="mt-1 text-xs text-slate-600">
                Configure your API key here. It is stored locally in SQLite for this machine.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-[1fr_200px_auto] md:items-end">
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-600">OpenAI API Key</span>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={openAISettings?.hasApiKey ? "Saved. Enter new key to replace." : "sk-..."}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-slate-600">Model</span>
                <input
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <button
                onClick={saveSettings}
                disabled={settingsState === "loading"}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                {settingsState === "loading" ? "Saving..." : "Save OpenAI Settings"}
              </button>
            </div>
            <div className="text-xs text-slate-600">
              <span>Key status: {openAISettings?.hasApiKey ? "configured" : "not configured"}</span>
              <span className="mx-2">|</span>
              <span>Source: {openAISettings?.keySource || "none"}</span>
              <span className="mx-2">|</span>
              <span>Model: {openAISettings?.model || modelInput}</span>
            </div>
            {settingsMessage ? (
              <p className={settingsState === "error" ? "text-xs text-rose-700" : "text-xs text-emerald-700"}>
                {settingsMessage}
              </p>
            ) : null}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="panel">
            <h2 className="mb-4 text-lg font-semibold">Today Brief / Recent Items</h2>
            <div className="space-y-3">
              {items.map((item) => (
                <button
                  key={item.id}
                  className={`w-full rounded-lg border p-4 text-left transition ${
                    selectedItem?.id === item.id
                      ? "border-accent-600 bg-accent-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold leading-5 text-ink-800">{item.title}</h3>
                    <div className="flex gap-2">
                      <span className="badge bg-slate-100 text-slate-700">{item.domain}</span>
                      <span className="badge bg-blue-50 text-blue-700">{item.category || item.rawCategory || "other"}</span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.source}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <p className={scoreClass(item.importanceScore)}>Importance: {item.importanceScore ?? "-"}</p>
                    <p className={scoreClass(item.difficultyScore)}>Difficulty: {item.difficultyScore ?? "-"}</p>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{item.oneSentenceSummary || "No AI summary yet."}</p>
                  <p className="mt-1 text-xs text-slate-600">{item.whyItMatters || "Why-it-matters pending."}</p>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">Action: {item.recommendedAction || "n/a"}</span>
                    <a
                      href={item.url}
                      className="text-accent-600 underline"
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Open source
                    </a>
                  </div>
                </button>
              ))}
              {items.length === 0 ? <p className="text-sm text-slate-500">No items yet. Run fetch to start.</p> : null}
            </div>
          </section>

          <section className="panel">
            <h2 className="mb-4 text-lg font-semibold">Detail Panel</h2>
            {!detail ? (
              <p className="text-sm text-slate-500">Select an item to inspect full analysis.</p>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <h3 className="font-semibold">{detail.title}</h3>
                  <p className="text-xs text-slate-500">{detail.source}</p>
                </div>
                <div>
                  <p className="font-medium">Summary</p>
                  <p className="text-slate-700">{detail.analysis?.summary || "No analysis summary yet."}</p>
                </div>
                <div>
                  <p className="font-medium">Key Terms Explained</p>
                  <ul className="mt-1 space-y-1">
                    {(detail.analysis?.keyTermsExplained || []).map((t) => (
                      <li key={t.term} className="rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-700">
                        <span className="font-semibold">{t.term}:</span> {t.explanation}
                      </li>
                    ))}
                    {(detail.analysis?.keyTermsExplained || []).length === 0 ? (
                      <li className="text-xs text-slate-500">No key terms yet.</li>
                    ) : null}
                  </ul>
                </div>
                <div>
                  <p className="font-medium">Career Signal</p>
                  <p className="text-slate-700">{detail.analysis?.careerSignal || "N/A"}</p>
                </div>
                <div>
                  <p className="font-medium">Business Signal</p>
                  <p className="text-slate-700">{detail.analysis?.businessSignal || "N/A"}</p>
                </div>
                <div>
                  <p className="font-medium">Investment Signal</p>
                  <p className="text-slate-700">{detail.analysis?.investmentSignal || "Trend observation only."}</p>
                </div>
              </div>
            )}
          </section>
        </div>

        <section className="panel">
          <h2 className="mb-4 text-lg font-semibold">Analytics Panel</h2>
          {!summary ? (
            <p className="text-sm text-slate-500">Loading analytics...</p>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Total Items" value={String(summary.totalItems)} />
                <StatCard label="AI Items" value={String(summary.totalAIItems)} />
                <StatCard label="Crypto Items" value={String(summary.totalCryptoItems)} />
                <StatCard label="Avg Importance" value={summary.averageImportanceScore.toFixed(2)} />
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <SimpleTable title="Category Distribution" rows={summary.categoryCounts.map((c) => [c.category, String(c.count)])} />
                <SimpleTable title="Top Sources" rows={summary.topSources.map((s) => [s.source, String(s.count)])} />
                <SimpleTable
                  title="Recommended Actions"
                  rows={summary.recommendedActionCounts.map((a) => [a.recommendedAction, String(a.count)])}
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard(props: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="text-xs text-slate-500">{props.label}</p>
      <p className="mt-1 text-xl font-semibold text-ink-800">{props.value}</p>
    </div>
  );
}

function SimpleTable({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-3 py-2 text-sm font-semibold">{title}</div>
      <div className="max-h-48 overflow-auto px-3 py-2">
        {rows.length === 0 ? (
          <p className="text-xs text-slate-500">No data</p>
        ) : (
          <table className="w-full text-xs">
            <tbody>
              {rows.map((row) => (
                <tr key={`${row[0]}-${row[1]}`} className="border-b border-slate-100 last:border-none">
                  <td className="py-1 pr-3 text-slate-600">{row[0]}</td>
                  <td className="py-1 text-right font-semibold text-slate-800">{row[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default App;
