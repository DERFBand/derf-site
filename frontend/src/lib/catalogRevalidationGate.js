const listeners = new Set();
let pendingRevalidations = 0;

function notifyListeners() {
  for (const listener of listeners) {
    listener(pendingRevalidations);
  }
}

export function getPendingCatalogRevalidations() {
  return pendingRevalidations;
}

export function subscribeCatalogRevalidation(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function beginCatalogRevalidation() {
  pendingRevalidations += 1;
  notifyListeners();
}

export function endCatalogRevalidation() {
  pendingRevalidations = Math.max(0, pendingRevalidations - 1);
  notifyListeners();
}
