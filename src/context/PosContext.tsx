import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import { DEFAULT_LOGO_PATH, ensureInitialWorkspaceData } from '../lib/seedDefaults';
import {
  enqueueOfflineOrder,
  flushOfflineQueue,
  getOfflineQueue,
  removeOfflineOrder,
} from '../lib/offlineQueue';
import { submitWaiterOrder } from '../lib/posActions';
import {
  AuditLog,
  CAFE_ID,
  CafeSettings,
  Category,
  DiningTable,
  Dish,
  Expense,
  OfflineQueuedOrder,
  Order,
  PosSession,
  Room,
  ROOT_ADMIN_EMAIL,
  SecuritySettings,
  TableSession,
  TerminalInvite,
  Waiter,
} from '../types/pos';

export interface ToastNotice {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
}

interface PosContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  isCloudAdmin: boolean;
  isStaffAuthorized: boolean;
  checkingAccess: boolean;
  posSession: PosSession | null;
  setPosSession: React.Dispatch<React.SetStateAction<PosSession | null>>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  isOnline: boolean;
  offlineQueue: OfflineQueuedOrder[];
  syncingOffline: boolean;
  queueOrderOffline: (order: OfflineQueuedOrder) => void;
  cancelOfflineQueuedOrder: (clientRequestId: string) => void;
  syncOfflineQueue: () => Promise<void>;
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
  terminalInvites: TerminalInvite[];
  loadingData: boolean;
  toasts: ToastNotice[];
  pushToast: (toast: Omit<ToastNotice, 'id'>) => void;
  dismissToast: (id: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  linkTerminalWithCode: (code: string) => Promise<void>;
  lockPosSession: () => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [isStaffAuthorized, setIsStaffAuthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [posSession, setPosSession] = useState<PosSession | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedOrder[]>(() => getOfflineQueue());
  const [syncingOffline, setSyncingOffline] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('islom_ota_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [cafeSettings, setCafeSettings] = useState<CafeSettings>({
    cafeId: CAFE_ID,
    cafeName: 'ISLOM OTA',
    logoUrl: DEFAULT_LOGO_PATH,
    currency: "so'm",
    updatedBy: '',
  });
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    cafeId: CAFE_ID,
    adminPasswordSet: false,
    adminPasswordHash: '',
    adminPasswordSalt: '',
    updatedBy: '',
  });

  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [tableSessions, setTableSessions] = useState<TableSession[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [terminalInvites, setTerminalInvites] = useState<TerminalInvite[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const seenOrderIdsRef = useRef<Set<string> | null>(null);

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

  const queueOrderOffline = useCallback((order: OfflineQueuedOrder) => {
    const next = enqueueOfflineOrder(order);
    setOfflineQueue(next);
  }, []);

  const cancelOfflineQueuedOrder = useCallback((clientRequestId: string) => {
    const next = removeOfflineOrder(clientRequestId);
    setOfflineQueue(next);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine || !firebaseUser || !isStaffAuthorized) return;
    if (getOfflineQueue().length === 0) return;

    setSyncingOffline(true);
    try {
      const { synced, failed } = await flushOfflineQueue(async (queued) => {
        return submitWaiterOrder({
          clientRequestId: queued.clientRequestId,
          waiter: { id: queued.waiterId, name: queued.waiterName },
          tableNumber: queued.tableName,
          roomId: queued.roomId,
          roomName: queued.roomName,
          tableId: queued.tableId,
          existingSessionId: queued.existingSessionId,
          note: queued.note,
          precomputedItems: queued.items,
        });
      });

      setOfflineQueue(getOfflineQueue());

      if (synced > 0) {
        pushToast({
          type: 'success',
          title: `${synced} ta oflayn buyurtma yuborildi`,
          message: 'Internet tiklangani uchun navbatdagi buyurtmalar bulutga saqlandi.',
        });
      }
      if (failed > 0) {
        pushToast({
          type: 'warning',
          title: `${failed} ta buyurtma sinxronlanmadi`,
          message: 'Qayta urinish uchun internet ulanishini tekshiring.',
        });
      }
    } finally {
      setSyncingOffline(false);
    }
  }, [firebaseUser, isStaffAuthorized, pushToast]);

  // Auto-flush offline queue when connectivity and auth are available
  useEffect(() => {
    if (isOnline && authReady && firebaseUser && isStaffAuthorized && offlineQueue.length > 0) {
      syncOfflineQueue();
    }
  }, [isOnline, authReady, firebaseUser, isStaffAuthorized, offlineQueue.length, syncOfflineQueue]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('islom_ota_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setIsCloudAdmin(false);
        setIsStaffAuthorized(false);
        setPosSession(null);
        setCheckingAccess(false);
        return;
      }

      setCheckingAccess(true);
      try {
        const isRoot =
          user.email?.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase() && user.emailVerified;
        if (isRoot) {
          await ensureInitialWorkspaceData(user.uid);
          setIsCloudAdmin(true);
          setIsStaffAuthorized(true);
        } else {
          const [adminDoc, staffDoc] = await Promise.all([
            getDoc(doc(db, 'admins', user.uid)),
            getDoc(doc(db, 'staffAccess', user.uid)),
          ]);
          const adminExists = adminDoc.exists();
          const staffExists = staffDoc.exists();
          if (adminExists) {
            await ensureInitialWorkspaceData(user.uid);
          }
          setIsCloudAdmin(adminExists);
          setIsStaffAuthorized(adminExists || staffExists);
        }
      } catch (err) {
        console.error('Access check error:', err);
      } finally {
        setCheckingAccess(false);
      }
    });

    return unsub;
  }, []);

  // Subscribe to real-time Firestore collections when signed in and authorized
  useEffect(() => {
    if (!authReady || !firebaseUser || !isStaffAuthorized) {
      setWaiters([]);
      setCategories([]);
      setDishes([]);
      setRooms([]);
      setTables([]);
      setTableSessions([]);
      setOrders([]);
      setExpenses([]);
      setAuditLogs([]);
      setTerminalInvites([]);
      seenOrderIdsRef.current = null;
      return;
    }

    setLoadingData(true);
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'cafe'),
        (snap) => {
          if (snap.exists()) {
            setCafeSettings(snap.data() as CafeSettings);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/cafe')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'security'),
        (snap) => {
          if (snap.exists()) {
            setSecuritySettings(snap.data() as SecuritySettings);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/security')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'waiters'), where('cafeId', '==', CAFE_ID), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as Waiter)
            .sort((a, b) => a.name.localeCompare(b.name));
          setWaiters(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'waiters')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'categories'), where('cafeId', '==', CAFE_ID), limit(50)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as Category)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          setCategories(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'dishes'), where('cafeId', '==', CAFE_ID), limit(250)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as Dish)
            .sort((a, b) => a.name.localeCompare(b.name));
          setDishes(list);
          setLoadingData(false);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'dishes')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms'), where('cafeId', '==', CAFE_ID), limit(80)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as Room)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
          setRooms(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'tables'), where('cafeId', '==', CAFE_ID), limit(250)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as DiningTable)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
          setTables(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'tables')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'tableSessions'), where('cafeId', '==', CAFE_ID), limit(200)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as TableSession)
            .sort((a, b) => (b.openedAt?.toMillis() || 0) - (a.openedAt?.toMillis() || 0));
          setTableSessions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'tableSessions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('cafeId', '==', CAFE_ID), limit(300)),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as Order)
            .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));

          // Notify Admin in real time when a new order arrives
          if (seenOrderIdsRef.current === null) {
            seenOrderIdsRef.current = new Set(list.map((o) => o.id));
          } else {
            for (const o of list) {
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
          }

          setOrders(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      )
    );

    if (isCloudAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'expenses'), where('cafeId', '==', CAFE_ID), limit(250)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Expense)
              .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
            setExpenses(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), where('cafeId', '==', CAFE_ID), limit(100)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as AuditLog)
              .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
            setAuditLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'terminalInvites'), where('cafeId', '==', CAFE_ID), limit(30)),
          (snap) => {
            setTerminalInvites(snap.docs.map((d) => d.data() as TerminalInvite));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'terminalInvites')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, isStaffAuthorized, isCloudAdmin, pushToast]);

  // Immediately revoke active waiter session if Admin blocks or deletes that waiter
  useEffect(() => {
    if (posSession?.role === 'OFITSIANT' && posSession.waiterId) {
      const current = waiters.find((w) => w.id === posSession.waiterId);
      if (waiters.length > 0 && (!current || current.isBlocked || !current.isActive)) {
        setPosSession(null);
        pushToast({
          type: 'warning',
          title: 'Kirish to‘xtatildi',
          message: 'Ofitsiant hisobi admin tomonidan bloklangan yoki o‘chirilgan.',
        });
      }
    }
  }, [waiters, posSession, pushToast]);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.';
      pushToast({ type: 'error', title: 'Google orqali kirib bo‘lmadi', message });
    }
  };

  const signOutCloud = async () => {
    setPosSession(null);
    await signOut(auth);
  };

  const linkTerminalWithCode = async (rawCode: string) => {
    if (!firebaseUser || !firebaseUser.email) {
      throw new Error('Avval Google hisobingizga kiring.');
    }
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(code) || code.length < 4) {
      throw new Error('Ulanish kodi noto‘g‘ri formatda.');
    }

    const inviteSnap = await getDoc(doc(db, 'terminalInvites', code));
    if (!inviteSnap.exists()) {
      throw new Error('Bunday ulanish kodi topilmadi.');
    }
    const invite = inviteSnap.data() as TerminalInvite;
    if (!invite.isActive) {
      throw new Error('Ushbu ulanish kodi faol emas.');
    }

    try {
      await setDoc(doc(db, 'staffAccess', firebaseUser.uid), {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        cafeId: CAFE_ID,
        inviteCode: code,
        createdAt: serverTimestamp(),
      });
      setIsStaffAuthorized(true);
      pushToast({
        type: 'success',
        title: 'Qurilma ulandi',
        message: 'Endi ofitsiant sifatida tizimga kirishingiz mumkin.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffAccess/${firebaseUser.uid}`);
    }
  };

  const lockPosSession = () => {
    setPosSession(null);
  };

  return (
    <PosContext.Provider
      value={{
        authReady,
        firebaseUser,
        isCloudAdmin,
        isStaffAuthorized,
        checkingAccess,
        posSession,
        setPosSession,
        theme,
        toggleTheme,
        isOnline,
        offlineQueue,
        syncingOffline,
        queueOrderOffline,
        cancelOfflineQueuedOrder,
        syncOfflineQueue,
        cafeSettings,
        securitySettings,
        waiters,
        categories,
        dishes,
        rooms,
        tables,
        tableSessions,
        orders,
        expenses,
        auditLogs,
        terminalInvites,
        loadingData,
        toasts,
        pushToast,
        dismissToast,
        signInWithGoogle,
        signOutCloud,
        linkTerminalWithCode,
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
