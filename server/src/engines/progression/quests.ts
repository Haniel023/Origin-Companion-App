import type { ProgressionSources, QuestEntry, QuestLogView, QuestStatus } from "@origin-companion/shared";

export interface QuestRow {
    uniqueName: string;
    name: string;
    description: string | null;
    excludeFromCodex: boolean;
}

/** Quest progress is not in public profile data, so every status here is manual. */
export function buildQuestLog(
    sources: ProgressionSources,
    rows: QuestRow[],
    manual: Map<string, { status: QuestStatus; updatedAt: string }>
): QuestLogView {
    const quests: QuestEntry[] = rows
        .filter((row) => !row.excludeFromCodex)
        .map((row) => {
            const entry = manual.get(row.uniqueName);
            return {
                uniqueName: row.uniqueName,
                name: row.name,
                description: row.description,
                status: entry?.status ?? null,
                updatedAt: entry?.updatedAt ?? null,
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

    return {
        sources,
        quests,
        totals: {
            quests: quests.length,
            complete: quests.filter((quest) => quest.status === "complete").length,
            inProgress: quests.filter((quest) => quest.status === "in-progress").length,
            untracked: quests.filter((quest) => quest.status === null).length,
        },
    };
}
