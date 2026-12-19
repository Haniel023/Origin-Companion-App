const LOCALE = "en-US";

const numberFormat = new Intl.NumberFormat(LOCALE);
const relativeFormat = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeStyle: "short" });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** "just now", "5 minutes ago", "in 2 hours", "yesterday". */
export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const diffSeconds = Math.round((Date.parse(iso) - now) / 1000);
  const abs = Math.abs(diffSeconds);

  if (abs < 45) return "just now";
  if (abs < 60 * 60) return relativeFormat.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 60 * 60 * 24) return relativeFormat.format(Math.round(diffSeconds / 3600), "hour");
  return relativeFormat.format(Math.round(diffSeconds / 86_400), "day");
}

export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

/** Whole hours, e.g. "1,234 h". */
export function formatHours(seconds: number): string {
  return `${formatNumber(Math.floor(seconds / 3600))} h`;
}

/** Mastery Rank as shown in game: ranks above 30 are Legendary ranks. */
export function formatMasteryRank(rank: number): { short: string; long: string } {
  if (rank > 30) {
    const legendary = rank - 30;
    return { short: `L${legendary}`, long: `Legendary ${legendary}` };
  }
  return { short: String(rank), long: `Mastery Rank ${rank}` };
}

/** Compact XP, e.g. "1.6M", "450K". */
export function formatXp(xp: number): string {
  return new Intl.NumberFormat(LOCALE, { notation: "compact", maximumFractionDigits: 1 }).format(xp);
}
