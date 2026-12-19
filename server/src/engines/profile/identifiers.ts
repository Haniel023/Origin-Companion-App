import type { IntrinsicTree, ItemFamily } from "@origin-companion/shared";

/**
 * Readable fallback names for internal identifiers. These are provisional:
 * game metadata (Phase 3) replaces them with official names.
 */
export function humanizeIdentifier(value: string): string {
    const segment = value.split("/").filter(Boolean).at(-1) ?? value;

    const words = segment
        .replace(/_/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .replace(/([a-zA-Z])(\d)/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim();

    return words || value;
}

/** Item family inferred from the identifier path (evidence: inferred). */
export function inferItemFamily(itemType: string): ItemFamily {
    if (/^\/Lotus\/Powersuits\/Archwing\//i.test(itemType)) return "archwing";
    if (/^\/Lotus\/Powersuits\/EntratiMech\//i.test(itemType)) return "necramech";
    if (/^\/Lotus\/Powersuits\//i.test(itemType)) return "warframe";
    if (/^\/Lotus\/Types\/Sentinels\/SentinelWeapons\//i.test(itemType)) return "weapon";
    if (/^\/Lotus\/Types\/(Game\/KubrowPet|Sentinels|Friendly\/Pets)\//i.test(itemType)) return "companion";
    if (/^\/Lotus\/Weapons\//i.test(itemType)) return "weapon";
    return "other";
}

/** Syndicate names for tags whose meaning is well established. */
const SYNDICATE_NAMES: Record<string, string> = {
    SteelMeridianSyndicate: "Steel Meridian",
    ArbitersSyndicate: "Arbiters of Hexis",
    CephalonSudaSyndicate: "Cephalon Suda",
    PerrinSyndicate: "The Perrin Sequence",
    RedVeilSyndicate: "Red Veil",
    NewLokaSyndicate: "New Loka",
    ConclaveSyndicate: "Conclave",
    CetusSyndicate: "Ostrons",
    QuillsSyndicate: "The Quills",
    SolarisSyndicate: "Solaris United",
    VoxSyndicate: "Vox Solaris",
    VentKidsSyndicate: "Ventkids",
    EntratiSyndicate: "Entrati",
    NecraloidSyndicate: "Necraloid",
    ZarimanSyndicate: "The Holdfasts",
    KahlSyndicate: "Kahl's Garrison",
};

export function syndicateName(tag: string): { name: string; verified: boolean } {
    const known = SYNDICATE_NAMES[tag];
    if (known) {
        return { name: known, verified: true };
    }
    return { name: humanizeIdentifier(tag.replace(/Syndicate$/, "")), verified: false };
}

const INTRINSIC_LABELS: Record<string, { tree: IntrinsicTree; label: string }> = {
    LPS_TACTICAL: { tree: "railjack", label: "Tactical" },
    LPS_PILOTING: { tree: "railjack", label: "Piloting" },
    LPS_GUNNERY: { tree: "railjack", label: "Gunnery" },
    LPS_ENGINEERING: { tree: "railjack", label: "Engineering" },
    LPS_COMMAND: { tree: "railjack", label: "Command" },
    LPS_DRIFT_COMBAT: { tree: "drifter", label: "Combat" },
    LPS_DRIFT_RIDING: { tree: "drifter", label: "Riding" },
    LPS_DRIFT_OPPORTUNITY: { tree: "drifter", label: "Opportunity" },
    LPS_DRIFT_ENDURANCE: { tree: "drifter", label: "Endurance" },
};

/** Intrinsic skill for an `LPS_` key. `LPP_` keys are point pools, not ranks, and return null. */
export function intrinsicSkill(key: string): { tree: IntrinsicTree; label: string } | null {
    if (!key.startsWith("LPS_")) {
        return null;
    }

    const known = INTRINSIC_LABELS[key];
    if (known) {
        return known;
    }

    const rest = key.slice("LPS_".length);
    const tree: IntrinsicTree = rest.startsWith("DRIFT_") ? "drifter" : "railjack";
    const label = rest
        .replace(/^DRIFT_/, "")
        .toLowerCase()
        .replace(/(^|_)([a-z])/g, (_match, separator: string, letter: string) =>
            `${separator ? " " : ""}${letter.toUpperCase()}`
        );

    return { tree, label };
}

/** Removes private-use glyphs (platform icons) that some display names carry. */
export function cleanDisplayName(value: string): string | null {
    const cleaned = value.replace(/[-]/g, "").trim();
    return cleaned || null;
}
