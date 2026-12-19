/** Warframe account IDs: 24 hexadecimal characters. Mirrors the server rule. */
export const ACCOUNT_ID_PATTERN = /^[0-9a-f]{24}$/;

export function normalizeAccountId(input: string): string {
  return input.trim().toLowerCase();
}

/** A user-facing problem with the input, or null when it looks valid. */
export function accountIdProblem(input: string): string | null {
  const value = normalizeAccountId(input);

  if (value === "") return "Enter your account ID.";
  if (value.length !== 24) return `Account IDs have 24 characters; this has ${value.length}.`;
  if (!ACCOUNT_ID_PATTERN.test(value)) return "Account IDs only contain the digits 0–9 and letters a–f.";
  return null;
}

/** Largest profile file accepted by the server. */
export const MAX_IMPORT_BYTES = 15 * 1024 * 1024;

export const SYNC_COOLDOWN_OPTIONS = [60, 120, 180, 360, 720, 1440] as const;

export function describeCooldown(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = minutes / 60;
  return hours === 24 ? "24 hours (once a day)" : `${hours} hour${hours === 1 ? "" : "s"}`;
}
