const CATEGORY_LABELS: Record<string, string> = {
  Warframes: "Warframes",
  Primary: "Primary weapons",
  Secondary: "Secondary weapons",
  Melee: "Melee weapons",
  "Arch-Gun": "Arch-guns",
  "Arch-Melee": "Arch-melee",
  Archwing: "Archwing",
  Sentinels: "Sentinels",
  Pets: "Companions",
  Mods: "Mods",
  Arcanes: "Arcanes",
  Resources: "Resources",
  Relics: "Relics",
  Quests: "Quests",
  Gear: "Gear",
  Node: "Star Chart nodes",
  Components: "Components",
  Misc: "Miscellaneous",
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

/** Codex link for an item identifier. */
export function codexItemPath(uniqueName: string): string {
  return `/codex?${new URLSearchParams({ item: uniqueName }).toString()}`;
}

export function formatChance(chance: number | null): string {
  if (chance === null) return "—";
  return `${chance < 1 ? chance.toFixed(2) : String(Math.round(chance * 100) / 100)}%`;
}
