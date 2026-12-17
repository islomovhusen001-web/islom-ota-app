import { DiningTable, Order, TableSession, TableVisualStatus } from '../types/pos';
import { getTimestampMillis } from './format';

export interface TableRuntimeState {
  table: DiningTable;
  status: TableVisualStatus;
  activeSession: TableSession | null;
  activeOrders: Order[];
  orderCount: number;
  totalAmount: number;
  waiterName: string;
  lastOrderAtMillis: number;
}

export function getTableStatusMeta(status: TableVisualStatus): {
  label: string;
  dotClass: string;
  badgeClass: string;
  cardBorderClass: string;
  bgTintClass: string;
} {
  switch (status) {
    case "Bo'sh":
      return {
        label: 'Bo‘sh',
        dotClass: 'bg-emerald-500',
        badgeClass: 'text-emerald-700 dark:text-emerald-300',
        cardBorderClass: 'border-emerald-300/80 dark:border-emerald-800/70',
        bgTintClass: 'bg-emerald-50/40 dark:bg-emerald-950/15',
      };
    case 'Band':
      return {
        label: 'Band',
        dotClass: 'bg-rose-500',
        badgeClass: 'text-rose-700 dark:text-rose-300',
        cardBorderClass: 'border-rose-300/80 dark:border-rose-800/70',
        bgTintClass: 'bg-rose-50/45 dark:bg-rose-950/20',
      };
    case 'Buyurtma kutilmoqda':
      return {
        label: 'Buyurtma kutilmoqda',
        dotClass: 'bg-amber-400',
        badgeClass: 'text-amber-700 dark:text-amber-300',
        cardBorderClass: 'border-amber-300/90 dark:border-amber-700/70',
        bgTintClass: 'bg-amber-50/50 dark:bg-amber-950/20',
      };
    case 'Buyurtma tayyor':
      return {
        label: 'Buyurtma tayyor',
        dotClass: 'bg-sky-500',
        badgeClass: 'text-sky-700 dark:text-sky-300',
        cardBorderClass: 'border-sky-300/90 dark:border-sky-700/70',
        bgTintClass: 'bg-sky-50/50 dark:bg-sky-950/20',
      };
    case 'Yopilgan':
    default:
      return {
        label: 'Yopilgan',
        dotClass: 'bg-slate-400',
        badgeClass: 'text-slate-600 dark:text-slate-400',
        cardBorderClass: 'border-slate-300/80 dark:border-slate-700/70',
        bgTintClass: 'bg-slate-100/70 dark:bg-slate-900/50',
      };
  }
}

export function computeTableRuntimeState(
  table: DiningTable,
  orders: Order[],
  tableSessions: TableSession[]
): TableRuntimeState {
  const activeSession =
    tableSessions.find((s) => s.tableId === table.id && s.status === 'Band') || null;

  const activeOrders = orders
    .filter((o) => {
      if (o.status === "To'landi" || o.status === 'Bekor qilindi') return false;
      if (o.tableId && o.tableId === table.id) return true;
      if (activeSession && o.tableSessionId === activeSession.id) return true;
      return false;
    })
    .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

  const orderCount = activeOrders.length;
  const totalAmount = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const latestOrder = activeOrders[0];
  const waiterName = latestOrder?.waiterName || activeSession?.waiterName || '';
  const lastOrderAtMillis = latestOrder
    ? getTimestampMillis(latestOrder.createdAt)
    : activeSession
      ? getTimestampMillis(activeSession.openedAt)
      : 0;

  let status: TableVisualStatus = "Bo'sh";

  if (table.isClosed) {
    status = 'Yopilgan';
  } else if (activeOrders.length > 0) {
    const hasReady = activeOrders.some((o) => o.status === 'Tayyor');
    const hasWaiting = activeOrders.some(
      (o) => o.status === 'Yangi' || o.status === 'Tayyorlanmoqda'
    );
    if (hasReady) {
      status = 'Buyurtma tayyor';
    } else if (hasWaiting) {
      status = 'Buyurtma kutilmoqda';
    } else {
      status = 'Band';
    }
  } else if (activeSession) {
    status = 'Band';
  }

  return {
    table,
    status,
    activeSession,
    activeOrders,
    orderCount,
    totalAmount,
    waiterName,
    lastOrderAtMillis,
  };
}
