export const BOARD_LAST_VISITED_AT = "boardLastVisitedAt";
const visitEvent = "timing:board-visited";
let inMemoryVisit: number | null = null;

export const getServerBoardVisit = () => undefined;

export function getBoardVisit(): number | null {
  try {
    const raw = window.localStorage.getItem(BOARD_LAST_VISITED_AT);
    const value = raw && /^\d+$/.test(raw) ? Number(raw) : null;
    if (value !== null && Number.isSafeInteger(value) && value <= Date.now()) {
      return Math.max(value, inMemoryVisit ?? 0);
    }
    return inMemoryVisit;
  } catch {
    return inMemoryVisit;
  }
}

export function recordBoardVisit() {
  const now = Date.now();
  try {
    window.localStorage.setItem(BOARD_LAST_VISITED_AT, String(now));
    inMemoryVisit = null;
  } catch {
    inMemoryVisit = now;
  }
  window.dispatchEvent(new Event(visitEvent));
}

export function subscribeToBoardVisits(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === BOARD_LAST_VISITED_AT || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(visitEvent, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(visitEvent, listener);
  };
}
