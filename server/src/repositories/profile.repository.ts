import type { ProfileSourceKind, SyncErrorCode, SyncStatus } from "@origin-companion/shared";

import { db, type DatabaseClient } from "../config/database.js";
import type { PlayerProfile, ProfileSnapshot } from "../generated/prisma/client.js";

export type { PlayerProfile, ProfileSnapshot };

/** Snapshots kept per profile; older ones are pruned when a new one is added. */
export const SNAPSHOT_RETENTION = 20;

export interface NewSnapshot {
    source: ProfileSourceKind;
    capturedAt: Date;
    contentHash: string;
    raw: string;
    normalized: string;
    normalizerVersion: number;
    displayName: string | null;
    masteryRank: number | null;
}

export interface SyncBookkeeping {
    syncStatus?: SyncStatus;
    syncErrorCode?: SyncErrorCode | null;
    lastSyncAttemptAt?: Date;
    lastSuccessfulSyncAt?: Date;
    displayName?: string | null;
    accountId?: string;
}

/** Snapshot columns without the large raw and normalized JSON. */
export type SnapshotMeta = Omit<ProfileSnapshot, "raw" | "normalized">;

const SNAPSHOT_META_SELECT = {
    id: true,
    profileId: true,
    source: true,
    capturedAt: true,
    lastConfirmedAt: true,
    contentHash: true,
    normalizerVersion: true,
    displayName: true,
    masteryRank: true,
} as const;

export interface ProfileRepository {
    getActive(): Promise<PlayerProfile | null>;
    create(
        profile: { accountId: string | null; connectedVia: ProfileSourceKind; displayName: string | null; syncedAt: Date },
        snapshot: NewSnapshot
    ): Promise<PlayerProfile>;
    updateBookkeeping(profileId: string, changes: SyncBookkeeping): Promise<PlayerProfile>;
    latestSnapshot(profileId: string): Promise<ProfileSnapshot | null>;
    latestSnapshotMeta(profileId: string): Promise<SnapshotMeta | null>;
    listSnapshotMeta(profileId: string, limit?: number): Promise<SnapshotMeta[]>;
    /** Stores a snapshot and prunes the oldest beyond the retention limit. */
    addSnapshot(profileId: string, snapshot: NewSnapshot): Promise<ProfileSnapshot>;
    confirmSnapshot(snapshotId: string, at: Date): Promise<void>;
    replaceNormalized(snapshotId: string, normalized: string, normalizerVersion: number): Promise<void>;
    /** Deletes the profile and every snapshot. */
    delete(profileId: string): Promise<void>;
}

export function createProfileRepository(client: DatabaseClient = db): ProfileRepository {
    return {
        getActive() {
            return client.playerProfile.findFirst({ orderBy: { createdAt: "asc" } });
        },

        create(profile, snapshot) {
            return client.playerProfile.create({
                data: {
                    accountId: profile.accountId,
                    connectedVia: profile.connectedVia,
                    displayName: profile.displayName,
                    syncStatus: "ok",
                    lastSyncAttemptAt: profile.syncedAt,
                    lastSuccessfulSyncAt: profile.syncedAt,
                    snapshots: { create: { ...snapshot, lastConfirmedAt: snapshot.capturedAt } },
                },
            });
        },

        updateBookkeeping(profileId, changes) {
            return client.playerProfile.update({ where: { id: profileId }, data: changes });
        },

        latestSnapshot(profileId) {
            return client.profileSnapshot.findFirst({
                where: { profileId },
                orderBy: [{ capturedAt: "desc" }, { id: "desc" }],
            });
        },

        latestSnapshotMeta(profileId) {
            return client.profileSnapshot.findFirst({
                where: { profileId },
                orderBy: [{ capturedAt: "desc" }, { id: "desc" }],
                select: SNAPSHOT_META_SELECT,
            });
        },

        listSnapshotMeta(profileId, limit = SNAPSHOT_RETENTION) {
            return client.profileSnapshot.findMany({
                where: { profileId },
                orderBy: [{ capturedAt: "desc" }, { id: "desc" }],
                take: limit,
                select: SNAPSHOT_META_SELECT,
            });
        },

        async addSnapshot(profileId, snapshot) {
            return client.$transaction(async (tx) => {
                const created = await tx.profileSnapshot.create({
                    data: { ...snapshot, profileId, lastConfirmedAt: snapshot.capturedAt },
                });

                const expired = await tx.profileSnapshot.findMany({
                    where: { profileId },
                    orderBy: [{ capturedAt: "desc" }, { id: "desc" }],
                    skip: SNAPSHOT_RETENTION,
                    select: { id: true },
                });

                if (expired.length > 0) {
                    await tx.profileSnapshot.deleteMany({
                        where: { id: { in: expired.map((row) => row.id) } },
                    });
                }

                return created;
            });
        },

        async confirmSnapshot(snapshotId, at) {
            await client.profileSnapshot.update({
                where: { id: snapshotId },
                data: { lastConfirmedAt: at },
            });
        },

        async replaceNormalized(snapshotId, normalized, normalizerVersion) {
            await client.profileSnapshot.update({
                where: { id: snapshotId },
                data: { normalized, normalizerVersion },
            });
        },

        async delete(profileId) {
            // Explicit, rather than relying on SQLite foreign-key enforcement.
            await client.$transaction([
                client.profileSnapshot.deleteMany({ where: { profileId } }),
                client.playerProfile.deleteMany({ where: { id: profileId } }),
            ]);
        },
    };
}
