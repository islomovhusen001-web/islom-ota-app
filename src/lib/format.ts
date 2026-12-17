import { Timestamp } from 'firebase/firestore';

export function formatCurrency(amount: number, currency = "so'm"): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('uz-UZ').replace(/,/g, ' ')} ${currency}`;
}

export function formatDateTime(ts?: Timestamp | number | Date | null): string {
  if (!ts) return '—';
  let date: Date;
  if (ts instanceof Timestamp) {
    date = ts.toDate();
  } else if (typeof ts === 'number') {
    if (ts <= 0) return '—';
    date = new Date(ts);
  } else {
    date = ts;
  }
  return new Intl.DateTimeFormat('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatTimeOnly(ts?: Timestamp | number | Date | null): string {
  if (!ts) return '—';
  let date: Date;
  if (ts instanceof Timestamp) {
    date = ts.toDate();
  } else if (typeof ts === 'number') {
    date = new Date(ts);
  } else {
    date = ts;
  }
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

export function getTimestampMillis(ts?: Timestamp | null): number {
  if (!ts) return 0;
  return ts.toMillis();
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
