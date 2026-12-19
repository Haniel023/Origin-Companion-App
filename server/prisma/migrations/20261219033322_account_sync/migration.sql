-- CreateTable
CREATE TABLE "player_profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT,
    "displayName" TEXT,
    "connectedVia" TEXT NOT NULL,
    "syncStatus" TEXT NOT NULL DEFAULT 'never',
    "syncErrorCode" TEXT,
    "lastSyncAttemptAt" DATETIME,
    "lastSuccessfulSyncAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "profile_snapshots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "capturedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastConfirmedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contentHash" TEXT NOT NULL,
    "raw" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "normalizerVersion" INTEGER NOT NULL,
    "displayName" TEXT,
    "masteryRank" INTEGER,
    CONSTRAINT "profile_snapshots_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "player_profiles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "player_profiles_accountId_key" ON "player_profiles"("accountId");

-- CreateIndex
CREATE INDEX "profile_snapshots_profileId_capturedAt_idx" ON "profile_snapshots"("profileId", "capturedAt");
