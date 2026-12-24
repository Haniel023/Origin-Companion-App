import type { BuildGuide, BuildGuideMod, BuildKind } from "@origin-companion/shared";
import { z } from "zod";

/**
 * Build basics: a curated list of widely used core mods per item type, resolved against the game
 * data (names, compatibility and max-rank effects), plus fixed principles and the item's own
 * critical and status chances. General starting points, not optimized builds.
 */

const wiki = (label: string, page: string) => ({ label: `Warframe Wiki: ${label}`, url: `https://wiki.warframe.com/w/${page}` });

interface GuideDefinition {
    label: string;
    /** Game data `compatName` the mods must have. */
    compat: string;
    mods: Array<[name: string, role: string]>;
    principles: string[];
}

const WEAPON_PRINCIPLES = [
    "Base damage and multishot come first: every other bonus multiplies with them.",
    "Two elemental mods combine into one element, for example Cold + Toxin make Viral and Electricity + Toxin make Corrosive.",
    "An Orokin Catalyst doubles mod capacity; Forma adds a polarity that halves the cost of matching mods.",
];

export const BUILD_GUIDES: Record<BuildKind, GuideDefinition> = {
    warframe: {
        label: "Warframe",
        compat: "WARFRAME",
        mods: [
            ["Vitality", "Health"],
            ["Steel Fiber", "Armor"],
            ["Redirection", "Shields"],
            ["Intensify", "Ability strength"],
            ["Streamline", "Ability efficiency"],
            ["Stretch", "Ability range"],
            ["Continuity", "Ability duration"],
            ["Flow", "Energy pool"],
        ],
        principles: [
            "Cover survival first: Vitality with Steel Fiber for frames with high armor, Redirection for frames that rely on shields.",
            "Choose ability mods by what the abilities do: strength for damage and buffs, range for area, duration for lasting effects, efficiency for casting often.",
            "An Orokin Reactor doubles mod capacity; Forma adds a polarity that halves the cost of matching mods.",
        ],
    },
    rifle: {
        label: "Primary (rifle, bow, sniper or launcher)",
        compat: "Rifle",
        mods: [
            ["Serration", "Base damage"],
            ["Split Chamber", "Multishot"],
            ["Point Strike", "Critical chance"],
            ["Vital Sense", "Critical damage"],
            ["Hellfire", "Heat"],
            ["Cryo Rounds", "Cold"],
            ["Stormbringer", "Electricity"],
            ["Infected Clip", "Toxin"],
        ],
        principles: WEAPON_PRINCIPLES,
    },
    shotgun: {
        label: "Shotgun",
        compat: "Shotgun",
        mods: [
            ["Point Blank", "Base damage"],
            ["Hell's Chamber", "Multishot"],
            ["Blunderbuss", "Critical chance"],
            ["Ravage", "Critical damage"],
            ["Incendiary Coat", "Heat"],
            ["Chilling Grasp", "Cold"],
            ["Charged Shell", "Electricity"],
            ["Contagious Spread", "Toxin"],
        ],
        principles: WEAPON_PRINCIPLES,
    },
    pistol: {
        label: "Secondary",
        compat: "Pistol",
        mods: [
            ["Hornet Strike", "Base damage"],
            ["Barrel Diffusion", "Multishot"],
            ["Pistol Gambit", "Critical chance"],
            ["Target Cracker", "Critical damage"],
            ["Heated Charge", "Heat"],
            ["Deep Freeze", "Cold"],
            ["Convulsion", "Electricity"],
            ["Pathogen Rounds", "Toxin"],
        ],
        principles: WEAPON_PRINCIPLES,
    },
    melee: {
        label: "Melee",
        compat: "Melee",
        mods: [
            ["Pressure Point", "Base damage"],
            ["True Steel", "Critical chance"],
            ["Organ Shatter", "Critical damage"],
            ["Fury", "Attack speed"],
            ["Blood Rush", "Critical chance with combo"],
            ["Weeping Wounds", "Status chance with combo"],
            ["Condition Overload", "Damage per status on the target"],
            ["Molten Impact", "Heat"],
            ["North Wind", "Cold"],
            ["Shocking Touch", "Electricity"],
            ["Fever Strike", "Toxin"],
        ],
        principles: [
            "Base damage first, then critical or status mods depending on the weapon.",
            "Combo-scaling mods (Blood Rush, Weeping Wounds, Condition Overload) grow stronger as you keep hitting.",
            "An Orokin Catalyst doubles mod capacity; Forma adds a polarity that halves the cost of matching mods.",
        ],
    },
};

/** Which guide applies to a game data entry, from its category and type. */
export function buildKindFor(category: string, type: string | null): BuildKind | null {
    if (category === "Warframes" && type === "Warframe") return "warframe";
    if (category === "Primary") {
        if (type === "Shotgun") return "shotgun";
        if (type === "Rifle" || type === "Bow" || type === "Sniper" || type === "Launcher") return "rifle";
        return null;
    }
    if (category === "Secondary" && (type === "Pistol" || type === "Dual Pistols" || type === "Throwing")) return "pistol";
    if (category === "Melee" && type === "Melee") return "melee";
    return null;
}

const modDataSchema = z.object({
    compatName: z.string().optional().catch(undefined),
    fusionLimit: z.number().optional().catch(undefined),
    levelStats: z.array(z.object({ stats: z.array(z.string()).catch([]) }).catch({ stats: [] })).optional().catch(undefined),
});

export interface ModRow {
    uniqueName: string;
    name: string;
    detail: string | null;
    data: string;
}

/** Game text markup such as "<DT_FIRE_COLOR>" is removed and line breaks become spaces. */
export function cleanEffect(text: string): string {
    return text
        .replace(/<[^>]+>/g, "")
        .replace(/\s*\n\s*/g, " ")
        .replace(/\s{2,}/g, " ")
        .trim();
}

function parseMod(row: ModRow) {
    let raw: unknown = {};
    try {
        raw = JSON.parse(row.data);
    } catch {
        raw = {};
    }
    const data = modDataSchema.parse(typeof raw === "object" && raw !== null ? raw : {});
    const effect = data.levelStats?.at(-1)?.stats.map(cleanEffect).filter(Boolean).join("; ") || null;
    return { compat: data.compatName ?? null, rank: data.fusionLimit ?? 0, effect };
}

/**
 * Picks the standard version of a mod: the right compatibility, preferring entries without a
 * "Beginner", "Intermediate" or "Expert" variant label, then the highest max rank.
 */
export function chooseMod(rows: ModRow[], compat: string): (ModRow & { effect: string | null }) | null {
    const candidates = rows
        .map((row) => ({ row, ...parseMod(row) }))
        .filter((entry) => entry.compat?.toLowerCase() === compat.toLowerCase());
    if (candidates.length === 0) return null;
    const variant = (detail: string | null) => (detail && /variant/i.test(detail) ? 1 : 0);
    candidates.sort((a, b) => variant(a.row.detail) - variant(b.row.detail) || b.rank - a.rank || a.row.uniqueName.localeCompare(b.row.uniqueName));
    const best = candidates[0]!;
    return { ...best.row, effect: best.effect };
}

export interface WeaponStats {
    criticalChance: number | null;
    procChance: number | null;
}

/** The item's own critical and status chances, turned into one sentence of advice. */
export function statAdvice(itemName: string, stats: WeaponStats): string | null {
    const { criticalChance, procChance } = stats;
    if (criticalChance === null || procChance === null) return null;
    const crit = Math.round(criticalChance * 100);
    const status = Math.round(procChance * 100);
    const lean =
        criticalChance >= 0.2 && procChance >= 0.2
            ? "both critical and status mods work well."
            : criticalChance >= 0.2
              ? "lean on critical chance and critical damage."
              : procChance >= 0.2
                ? "lean on status and elemental mods."
                : "neither is high, so base damage, multishot and elements matter most.";
    return `${itemName} has ${crit}% critical chance and ${status}% status chance: ${lean}`;
}

export function readWeaponStats(data: string): WeaponStats {
    try {
        const parsed = z
            .object({ criticalChance: z.number().optional().catch(undefined), procChance: z.number().optional().catch(undefined) })
            .parse(JSON.parse(data));
        return { criticalChance: parsed.criticalChance ?? null, procChance: parsed.procChance ?? null };
    } catch {
        return { criticalChance: null, procChance: null };
    }
}

export function assembleGuide(
    item: { uniqueName: string; name: string; data: string },
    kind: BuildKind,
    modsByName: Map<string, ModRow[]>,
    owned: Set<string>
): BuildGuide {
    const definition = BUILD_GUIDES[kind];
    const mods: BuildGuideMod[] = definition.mods.flatMap(([name, role]) => {
        const chosen = chooseMod(modsByName.get(name) ?? [], definition.compat);
        if (!chosen) return [];
        const variants = (modsByName.get(name) ?? []).map((row) => row.uniqueName);
        return [{ uniqueName: chosen.uniqueName, name, role, effect: chosen.effect, owned: variants.some((id) => owned.has(id)) ? true : null }];
    });
    const advice = kind === "warframe" ? null : statAdvice(item.name, readWeaponStats(item.data));

    return {
        uniqueName: item.uniqueName,
        itemName: item.name,
        kind,
        kindLabel: definition.label,
        principles: advice ? [advice, ...definition.principles] : definition.principles,
        mods,
        sources: [wiki("Mods", "Mods"), wiki("Damage", "Damage"), wiki("Forma", "Forma")],
    };
}

export const ALL_GUIDE_MOD_NAMES = [...new Set(Object.values(BUILD_GUIDES).flatMap((guide) => guide.mods.map(([name]) => name)))];
