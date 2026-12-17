export type TimestampLike = number | Date | { toMillis?: () => number } | null | undefined;

export function formatCurrency(amount: number, currency = "so'm"): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('uz-UZ').replace(/,/g, ' ')} ${currency}`;
}

export function getTimestampMillis(ts?: TimestampLike): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return 0;
}

export function formatDateTime(ts?: TimestampLike): string {
  const ms = getTimestampMillis(ts);
  if (ms <= 0) return '—';
  const date = new Date(ms);
  return new Intl.DateTimeFormat('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatTimeOnly(ts?: TimestampLike): string {
  const ms = getTimestampMillis(ts);
  if (ms <= 0) return '—';
  const date = new Date(ms);
  return new Intl.DateTimeFormat('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateSafeId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${random}`;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `IO-${hh}${mm}-${rand}`;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
