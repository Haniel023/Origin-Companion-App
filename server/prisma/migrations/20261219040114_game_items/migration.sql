-- CreateTable
CREATE TABLE "game_items" (
    "uniqueName" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameLower" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "type" TEXT,
    "detail" TEXT,
    "description" TEXT,
    "masterable" BOOLEAN NOT NULL,
    "masteryReq" INTEGER,
    "maxLevelCap" INTEGER,
    "tradable" BOOLEAN NOT NULL,
    "isPrime" BOOLEAN NOT NULL,
    "vaulted" BOOLEAN,
    "excludeFromCodex" BOOLEAN NOT NULL DEFAULT false,
    "wikiUrl" TEXT,
    "releaseDate" TEXT,
    "sourceFile" TEXT NOT NULL,
    "data" TEXT NOT NULL
);

-- CreateIndex
CREATE INDEX "game_items_category_idx" ON "game_items"("category");

-- CreateIndex
CREATE INDEX "game_items_nameLower_idx" ON "game_items"("nameLower");
