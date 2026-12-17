import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getTimestampMillis } from '../lib/format';
import { loadPosDatabase, subscribePosDatabase } from '../lib/localStore';
import { PosDatabase } from '../lib/seedDefaults';
import {
  AuditLog,
  CafeSettings,
  Category,
  DiningTable,
  Dish,
  Expense,
  Order,
  PosSession,
  Room,
  SecuritySettings,
  TableSession,
  Waiter,
} from '../types/pos';

export interface ToastNotice {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
}

const SESSION_STORAGE_KEY = 'islom_ota_pos_session_v1';

function readSavedSession(): PosSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PosSession>;
    if (parsed.role === 'ADMIN' || parsed.role === 'OFITSIANT') {
      return {
        role: parsed.role,
        waiterId: parsed.waiterId,
        displayName: parsed.displayName || (parsed.role === 'ADMIN' ? 'Bosh Admin' : 'Ofitsiant'),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function sortDatabaseSlices(db: PosDatabase) {
  return {
    cafeSettings: db.cafeSettings,
    securitySettings: db.securitySettings,
    waiters: [...db.waiters].sort((a, b) => a.name.localeCompare(b.name)),
    categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    dishes: [...db.dishes].sort((a, b) => a.name.localeCompare(b.name)),
    rooms: [...db.rooms].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    tables: [...db.tables].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    tableSessions: [...db.tableSessions].sort(
      (a, b) => getTimestampMillis(b.openedAt) - getTimestampMillis(a.openedAt)
    ),
    orders: [...db.orders].sort(
      (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    ),
    expenses: [...db.expenses].sort(
      (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    ),
    auditLogs: [...db.auditLogs].sort(
      (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    ),
  };
}

interface PosContextValue {
  posSession: PosSession | null;
  setPosSession: React.Dispatch<React.SetStateAction<PosSession | null>>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  isOnline: boolean;
  cafeSettings: CafeSettings;
  securitySettings: SecuritySettings;
  waiters: Waiter[];
  categories: Category[];
  dishes: Dish[];
  rooms: Room[];
  tables: DiningTable[];
  tableSessions: TableSession[];
  orders: Order[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  toasts: ToastNotice[];
  pushToast: (toast: Omit<ToastNotice, 'id'>) => void;
  dismissToast: (id: string) => void;
  lockPosSession: () => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  const [posSession, setPosSession] = useState<PosSession | null>(() => readSavedSession());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('islom_ota_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [dbState, setDbState] = useState(() => sortDatabaseSlices(loadPosDatabase()));
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const seenOrderIdsRef = useRef<Set<string>>(new Set(dbState.orders.map((o) => o.id)));

  const pushToast = useCallback((toast: Omit<ToastNotice, 'id'>) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('islom_ota_theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      if (posSession) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(posSession));
      } else {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [posSession]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Subscribe to in-tab mutations and cross-tab localStorage updates
  useEffect(() => {
    const unsub = subscribePosDatabase((nextDb) => {
      const sorted = sortDatabaseSlices(nextDb);

      for (const o of sorted.orders) {
        if (!seenOrderIdsRef.current.has(o.id)) {
          seenOrderIdsRef.current.add(o.id);
          if (o.status === 'Yangi') {
            pushToast({
              type: 'info',
              title: `Yangi buyurtma: ${o.orderNumber}`,
              message: `${o.waiterName} · ${o.roomName ? `${o.roomName} · ` : ''}${o.tableNumber} · ${o.totalAmount.toLocaleString('uz-UZ')} so‘m`,
            });
          }
        }
      }

      setDbState(sorted);
    });

    return unsub;
  }, [pushToast]);

  // Immediately revoke active waiter session if Admin blocks, deactivates, or deletes that waiter
  useEffect(() => {
    if (posSession?.role === 'OFITSIANT' && posSession.waiterId) {
      const current = dbState.waiters.find((w) => w.id === posSession.waiterId);
      if (!current || current.isBlocked || !current.isActive) {
        setPosSession(null);
        pushToast({
          type: 'warning',
          title: 'Kirish to‘xtatildi',
          message: 'Ofitsiant hisobi admin tomonidan bloklangan yoki o‘chirilgan.',
        });
      }
    }
  }, [dbState.waiters, posSession, pushToast]);

  const lockPosSession = () => {
    setPosSession(null);
  };

  return (
    <PosContext.Provider
      value={{
        posSession,
        setPosSession,
        theme,
        toggleTheme,
        isOnline,
        cafeSettings: dbState.cafeSettings,
        securitySettings: dbState.securitySettings,
        waiters: dbState.waiters,
        categories: dbState.categories,
        dishes: dbState.dishes,
        rooms: dbState.rooms,
        tables: dbState.tables,
        tableSessions: dbState.tableSessions,
        orders: dbState.orders,
        expenses: dbState.expenses,
        auditLogs: dbState.auditLogs,
        toasts,
        pushToast,
        dismissToast,
        lockPosSession,
      }}
    >
      {children}
    </PosContext.Provider>
  );
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used inside PosProvider');
  return ctx;
}
