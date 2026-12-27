let detailFromList: string | undefined;

// A normal Link still owns browser history. This marker distinguishes a list click from a deep link.
export function markBoardListEntry(list: string, detail: string) {
  detailFromList = window.location.pathname === list ? detail : undefined;
}

export function returnToBoardList(detail: string) {
  if (detailFromList !== detail || window.location.pathname !== detail) return false;
  // Only use Back when the previous history entry really was the list. Editor transitions clear this marker.
  detailFromList = undefined;
  window.history.back();
  return true;
}

export function clearBoardListEntry() { detailFromList = undefined; }
