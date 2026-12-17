import { createSeedDatabase, PosDatabase } from './seedDefaults';

export const POS_STORAGE_KEY = 'islom_ota_pos_db_v1';

type Listener = (db: PosDatabase) => void;
const listeners = new Set<Listener>();

function normalizeDatabase(raw: Partial<PosDatabase> | null | undefined): PosDatabase {
  const defaults = createSeedDatabase();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  return {
    cafeSettings:
      raw.cafeSettings && typeof raw.cafeSettings === 'object'
        ? { ...defaults.cafeSettings, ...raw.cafeSettings }
        : defaults.cafeSettings,
    securitySettings:
      raw.securitySettings && typeof raw.securitySettings === 'object'
        ? { ...defaults.securitySettings, ...raw.securitySettings }
        : defaults.securitySettings,
    waiters: Array.isArray(raw.waiters) ? raw.waiters : [],
    categories: Array.isArray(raw.categories) ? raw.categories : defaults.categories,
    dishes: Array.isArray(raw.dishes) ? raw.dishes : defaults.dishes,
    rooms: Array.isArray(raw.rooms) ? raw.rooms : defaults.rooms,
    tables: Array.isArray(raw.tables) ? raw.tables : defaults.tables,
    tableSessions: Array.isArray(raw.tableSessions) ? raw.tableSessions : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    orderHistory:
      raw.orderHistory && typeof raw.orderHistory === 'object' ? raw.orderHistory : {},
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
  };
}

export function loadPosDatabase(): PosDatabase {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedDatabase();
      savePosDatabase(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<PosDatabase>;
    return normalizeDatabase(parsed);
  } catch {
    const seeded = createSeedDatabase();
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      // Ignore write failures in restricted browsing modes
    }
    return seeded;
  }
}

export function savePosDatabase(db: PosDatabase): void {
  try {
    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw new Error(
      'Brauzer xotirasi (localStorage) to‘ldi. Eski rasmlar yoki yozuvlarni kamaytirib qayta urining.'
    );
  }
  listeners.forEach((fn) => fn(db));
}

export function updatePosDatabase<T>(mutator: (draft: PosDatabase) => T): T {
  const current = loadPosDatabase();
  const result = mutator(current);
  savePosDatabase(current);
  return result;
}

export function subscribePosDatabase(listener: Listener): () => void {
  listeners.add(listener);

  const onStorage = (e: StorageEvent) => {
    if (e.key === POS_STORAGE_KEY) {
      listener(loadPosDatabase());
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
