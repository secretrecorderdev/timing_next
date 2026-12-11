type CommonModalBackHandler = () => void;

const backHandlers: { handler: CommonModalBackHandler; keepRegistered: boolean }[] = [];

export function registerCommonModalBackHandler(handler: CommonModalBackHandler, { keepRegistered = false } = {}) {
  const entry = { handler, keepRegistered };
  backHandlers.push(entry);

  return () => {
    const index = backHandlers.lastIndexOf(entry);
    if (index >= 0) {
      backHandlers.splice(index, 1);
    }
  };
}

export function closeTopmostCommonModal(): boolean {
  const entry = backHandlers.at(-1);
  if (!entry) {
    return false;
  }

  if (!entry.keepRegistered) backHandlers.pop();
  entry.handler();
  return true;
}

export function resetCommonModalBackStack() {
  backHandlers.length = 0;
}
