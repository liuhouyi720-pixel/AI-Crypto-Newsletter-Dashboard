-- CreateTable
CREATE TABLE IF NOT EXISTS "Source" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "IntelligenceItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceId" TEXT NOT NULL,
    "externalId" TEXT,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "author" TEXT,
    "domain" TEXT NOT NULL,
    "rawCategory" TEXT,
    "publishedAt" DATETIME,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rawContent" TEXT NOT NULL,
    "rawSummary" TEXT,
    "contentHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IntelligenceItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AIAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "oneSentenceSummary" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "whyItMatters" TEXT NOT NULL,
    "importanceScore" INTEGER NOT NULL,
    "difficultyScore" INTEGER NOT NULL,
    "noveltyScore" INTEGER NOT NULL,
    "keyTermsJson" TEXT NOT NULL,
    "keyTermsExplainedJson" TEXT NOT NULL,
    "careerSignal" TEXT NOT NULL,
    "businessSignal" TEXT NOT NULL,
    "investmentSignal" TEXT NOT NULL,
    "recommendedAction" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIAnalysis_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "IntelligenceItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "DailyRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "status" TEXT NOT NULL,
    "itemsFetched" INTEGER NOT NULL DEFAULT 0,
    "itemsAnalyzed" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Source_name_key" ON "Source"("name");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "IntelligenceItem_url_idx" ON "IntelligenceItem"("url");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "IntelligenceItem_contentHash_idx" ON "IntelligenceItem"("contentHash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "IntelligenceItem_publishedAt_idx" ON "IntelligenceItem"("publishedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "IntelligenceItem_domain_idx" ON "IntelligenceItem"("domain");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "IntelligenceItem_sourceId_externalId_key" ON "IntelligenceItem"("sourceId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "IntelligenceItem_sourceId_url_key" ON "IntelligenceItem"("sourceId", "url");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AIAnalysis_itemId_key" ON "AIAnalysis"("itemId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AIAnalysis_domain_category_idx" ON "AIAnalysis"("domain", "category");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AIAnalysis_importanceScore_idx" ON "AIAnalysis"("importanceScore");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AIAnalysis_recommendedAction_idx" ON "AIAnalysis"("recommendedAction");


