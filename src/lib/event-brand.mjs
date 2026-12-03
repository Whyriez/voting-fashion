export const DEFAULT_EVENT_NAME = "Peragaan Busana BPS";
export const LEGACY_EVENT_NAMES = ["Rona Runway", "Runway Night 2026", "Fashion Show Voting"];

/** @param {string | null | undefined} eventName */
export function resolveEventName(eventName) {
  return !eventName || LEGACY_EVENT_NAMES.includes(eventName)
    ? DEFAULT_EVENT_NAME
    : eventName;
}
