const numberFormat = new Intl.NumberFormat("en-US");

export function formatCredits(credits: number): string {
  return `${numberFormat.format(credits)} credits`;
}

/** Foundry time: "12 h", "1 d 12 h", "30 min". */
export function formatBuildTime(seconds: number): string {
  if (seconds <= 0) return "none";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest > 0 ? `${days} d ${rest} h` : `${days} d`;
}

export function formatCount(count: number): string {
  return numberFormat.format(count);
}
