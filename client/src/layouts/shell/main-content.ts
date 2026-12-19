export const MAIN_CONTENT_ID = "main-content";

/** Moves keyboard and screen reader focus to the page's main landmark. */
export function focusMainContent() {
  document.getElementById(MAIN_CONTENT_ID)?.focus();
}
