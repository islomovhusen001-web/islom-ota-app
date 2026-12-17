import { OfflineQueuedOrder } from '../types/pos';

const OFFLINE_QUEUE_KEY = 'islom_ota_offline_queue_v1';

let flushInFlight: Promise<{ synced: number; failed: number }> | null = null;

export function getOfflineQueue(): OfflineQueuedOrder[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as OfflineQueuedOrder[];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: OfflineQueuedOrder[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function enqueueOfflineOrder(order: OfflineQueuedOrder): OfflineQueuedOrder[] {
  const existing = getOfflineQueue();
  if (existing.some((o) => o.clientRequestId === order.clientRequestId)) {
    return existing;
  }
  const next = [order, ...existing];
  saveOfflineQueue(next);
  return next;
}

export function removeOfflineOrder(clientRequestId: string): OfflineQueuedOrder[] {
  const next = getOfflineQueue().filter((o) => o.clientRequestId !== clientRequestId);
  saveOfflineQueue(next);
  return next;
}

export function markOfflineOrderError(
  clientRequestId: string,
  errorMessage: string
): OfflineQueuedOrder[] {
  const next = getOfflineQueue().map((o) =>
    o.clientRequestId === clientRequestId ? { ...o, lastError: errorMessage } : o
  );
  saveOfflineQueue(next);
  return next;
}

export async function flushOfflineQueue(
  submitter: (queued: OfflineQueuedOrder) => Promise<string>
): Promise<{ synced: number; failed: number }> {
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    let synced = 0;
    let failed = 0;
    const queue = [...getOfflineQueue()].reverse(); // oldest first

    for (const item of queue) {
      if (!navigator.onLine) break;
      try {
        await submitter(item);
        removeOfflineOrder(item.clientRequestId);
        synced += 1;
      } catch (err) {
        failed += 1;
        const msg = err instanceof Error ? err.message : 'Sinxronlashda xatolik';
        markOfflineOrderError(item.clientRequestId, msg);
      }
    }

    return { synced, failed };
  })();

  try {
    return await flushInFlight;
  } finally {
    flushInFlight = null;
  }
}
