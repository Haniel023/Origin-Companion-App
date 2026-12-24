-- CreateTable
CREATE TABLE "market_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameLower" TEXT NOT NULL,
    "gameRef" TEXT NOT NULL,
    "tags" TEXT NOT NULL,
    "maxRank" INTEGER,
    "ducats" INTEGER,
    "vaulted" BOOLEAN,
    "bulkTradable" BOOLEAN NOT NULL DEFAULT false,
    "subtypes" TEXT,
    "thumb" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "market_snapshots" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "subtype" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "crossplay" BOOLEAN NOT NULL,
    "capturedAt" DATETIME NOT NULL,
    "sellCount" INTEGER NOT NULL,
    "buyCount" INTEGER NOT NULL,
    "lowestSell" INTEGER,
    "medianSell" REAL,
    "highestBuy" INTEGER
);

-- CreateTable
CREATE TABLE "market_watch" (
    "slug" TEXT NOT NULL PRIMARY KEY,
    "rank" INTEGER,
    "subtype" TEXT,
    "targetPrice" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "market_items_slug_key" ON "market_items"("slug");

-- CreateIndex
CREATE INDEX "market_items_gameRef_idx" ON "market_items"("gameRef");

-- CreateIndex
CREATE INDEX "market_items_nameLower_idx" ON "market_items"("nameLower");

-- CreateIndex
CREATE INDEX "market_snapshots_slug_rank_subtype_capturedAt_idx" ON "market_snapshots"("slug", "rank", "subtype", "capturedAt");
