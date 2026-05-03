# Personal Intelligence Hub

Personal Intelligence Hub is a local-only AI + Crypto intelligence dashboard. It automatically fetches stable information sources, runs structured OpenAI analysis, stores results in SQLite, and gives you a clean dashboard for daily reading plus long-term SQL analysis.

## Why this project

- Reduce repetitive daily reading work for AI/Crypto updates.
- Learn by building: AI APIs, data pipeline design, backend engineering, and analytics workflow.
- Build a clean historical dataset for MSBA-style trend analysis.

## Tech Stack

- Frontend: Vite + React + TypeScript + Tailwind CSS
- Backend: Node.js + Express + TypeScript
- Database: SQLite
- ORM: Prisma
- AI: OpenAI API (structured JSON schema output)
- Package Manager: pnpm workspace monorepo

## Project Structure

```text
personal-intelligence-hub/
  apps/
    server/
    web/
  prisma/
    schema.prisma
  .env.example
  README.md
```

## Setup

1. Install dependencies:

```bash
pnpm install
```

2. Create env file:

```bash
cp .env.example .env
```

3. Edit `.env`:

```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4.1-mini
DATABASE_URL="file:./dev.db"
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
```

## Initialize Database

Run migration SQL and Prisma client generation:

```bash
pnpm db:migrate
pnpm db:generate
```

Optional (if your local Prisma engine supports it):

```bash
pnpm db:migrate:dev
```

SQLite file location (with `DATABASE_URL="file:./dev.db"`):
- `prisma/dev.db`

## Run the App

Run frontend + backend together:

```bash
pnpm dev
```

Default local URLs:
- Web: [http://localhost:5173](http://localhost:5173)
- API: [http://localhost:4000](http://localhost:4000)

If you prefer separate terminals:

```bash
pnpm --filter @hub/server dev
pnpm --filter @hub/web dev
```

## How to use Fetch Today’s Intelligence

1. Open the web app.
2. In Control Panel, choose domains (`AI`, `Crypto`) and set `limit`.
3. Click **Fetch Today's Intelligence**.
4. The server runs: source fetch -> dedupe -> OpenAI analysis -> SQLite storage.

OpenAI API key setup in UI:
1. In the dashboard, open **OpenAI Settings**.
2. Paste your API key and optionally change model.
3. Click **Save OpenAI Settings**.
4. The key is saved locally in SQLite (`AppSetting` table).

## Implemented Sources (MVP)

- AI Research:
  - arXiv API (query set: AI, ML, LLM, agents, multimodal, RAG)
- AI Industry/Product (RSS abstraction):
  - OpenAI Blog RSS
  - Anthropic News RSS (configured; may return 404 depending on upstream feed availability)
  - Google DeepMind Blog RSS
- Crypto/Web3:
  - Ethereum Foundation Blog RSS
  - CoinGecko API (BTC/ETH/SOL market snapshots)

RSS failure policy in MVP:
- Skip that source and continue the run.
- Error is recorded in `DailyRun.errorMessage`.

## API Endpoints

- `GET /api/health`
- `POST /api/fetch`
  - body example:
    ```json
    {
      "domains": ["AI", "Crypto"],
      "limit": 10
    }
    ```
- `GET /api/items`
  - query: `domain`, `category`, `source`, `minImportance`, `recommendedAction`, `limit`
- `GET /api/items/:id`
- `GET /api/analytics/summary`
- `GET /api/analytics/trends`

## Prisma Studio

Inspect data visually:

```bash
pnpm db:studio
```

## Example SQL Queries

Run these in SQLite tools against `prisma/dev.db`.

1. Category count in last 30 days:

```sql
SELECT a.category, COUNT(*) AS count
FROM AIAnalysis a
JOIN IntelligenceItem i ON i.id = a.itemId
WHERE i.publishedAt >= datetime('now', '-30 days')
GROUP BY a.category
ORDER BY count DESC;
```

2. Category with highest average importance:

```sql
SELECT a.category, ROUND(AVG(a.importanceScore), 2) AS avg_importance
FROM AIAnalysis a
GROUP BY a.category
ORDER BY avg_importance DESC;
```

3. Top sources:

```sql
SELECT s.name AS source, COUNT(*) AS count
FROM IntelligenceItem i
JOIN Source s ON s.id = i.sourceId
GROUP BY s.name
ORDER BY count DESC
LIMIT 10;
```

4. Recommended action distribution:

```sql
SELECT recommendedAction, COUNT(*) AS count
FROM AIAnalysis
GROUP BY recommendedAction
ORDER BY count DESC;
```

## Notes

- No API keys are hardcoded.
- `.env` is git-ignored.
- OpenAI failure does not crash the entire run: item is saved and run status can be `partial`.
- Investment signal prompt is constrained to trend observation only (no buy/sell advice).
