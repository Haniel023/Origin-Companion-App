import { useMatches } from "react-router";

/** Attached to routes as `handle`; drives the header and document title. */
export interface RouteMeta {
  title: string;
  /** Eyebrow shown above the title in the header, e.g. a navigation group. */
  group?: string;
}

export function isRouteMeta(value: unknown): value is RouteMeta {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { title?: unknown }).title === "string"
  );
}

/** Metadata of the deepest matched route that declares one. */
export function useRouteMeta(): RouteMeta | undefined {
  const matches = useMatches();

  for (let index = matches.length - 1; index >= 0; index--) {
    const { handle } = matches[index];

    if (isRouteMeta(handle)) {
      return handle;
    }
  }

  return undefined;
}
