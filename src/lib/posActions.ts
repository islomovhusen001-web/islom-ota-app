import {
  ActorRole,
  CAFE_ID,
  CartItem,
  Category,
  DiningTable,
  Dish,
  Expense,
  ExpenseCategory,
  Order,
  OrderHistoryEntry,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Room,
  TableSession,
  Waiter,
} from '../types/pos';
import { generateOrderNumber, generateSafeId, sanitizeText } from './format';
import { loadPosDatabase, updatePosDatabase } from './localStore';
import { hashPasswordLocally } from './securityApi';

const MAX_AUDIT_LOGS = 250;

function appendAuditEntry(
  auditLogs: ReturnType<typeof loadPosDatabase>['auditLogs'],
  params: {
    actorRole: ActorRole;
    actorName: string;
    actorUid?: string;
    action: string;
    details: string;
  }
): void {
  const now = Date.now();
  auditLogs.unshift({
    id: generateSafeId('log'),
    cafeId: CAFE_ID,
    actorRole: params.actorRole,
    actorName: sanitizeText(params.actorName, 80) || 'Tizim',
    actorUid: params.actorUid || (params.actorRole === 'ADMIN' ? 'local_admin' : 'local_staff'),
    action: sanitizeText(params.action, 100),
    details: sanitizeText(params.details, 300),
    createdAt: now,
  });
  if (auditLogs.length > MAX_AUDIT_LOGS) {
    auditLogs.length = MAX_AUDIT_LOGS;
  }
}

export async function writeAuditLog(params: {
  actorRole: ActorRole;
  actorName: string;
  action: string;
  details: string;
}): Promise<void> {
  updatePosDatabase((db) => {
    appendAuditEntry(db.auditLogs, params);
  });
}

export async function setAdminPassword(newPassword: string, actorName: string): Promise<void> {
  const { hash, salt } = await hashPasswordLocally(newPassword);
  const now = Date.now();
  updatePosDatabase((db) => {
    db.securitySettings = {
      cafeId: CAFE_ID,
      adminPasswordSet: true,
      adminPasswordHash: hash,
      adminPasswordSalt: salt,
      updatedBy: sanitizeText(actorName, 80) || 'Admin',
      updatedAt: now,
    };
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Admin paroli yangilandi',
      details: 'Xavfsizlik sozlamalarida admin paroli muvaffaqiyatli o‘zgartirildi.',
    });
  });
}

export async function updateCafeBranding(params: {
  cafeName: string;
  logoUrl: string;
  currency?: string;
  actorName: string;
}): Promise<void> {
  const now = Date.now();
  updatePosDatabase((db) => {
    db.cafeSettings = {
      cafeId: CAFE_ID,
      cafeName: sanitizeText(params.cafeName, 80) || 'ISLOM OTA',
      logoUrl: params.logoUrl.slice(0, 250000),
      currency: sanitizeText(params.currency || "so'm", 16),
      updatedBy: sanitizeText(params.actorName, 80) || 'Admin',
      updatedAt: now,
    };
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName: params.actorName,
      action: 'Kafe ma’lumotlari yangilandi',
      details: `Kafe nomi "${sanitizeText(params.cafeName, 80)}" etib saqlandi.`,
    });
  });
}

export async function createWaiterAccount(name: string, actorName: string): Promise<string> {
  const cleanName = sanitizeText(name, 80);
  if (cleanName.length < 2) {
    throw new Error('Ofitsiant ismi kamida 2 ta harf bo‘lishi kerak.');
  }
  const id = generateSafeId('w');
  const now = Date.now();

  updatePosDatabase((db) => {
    db.waiters.push({
      id,
      cafeId: CAFE_ID,
      name: cleanName,
      isActive: true,
      isBlocked: false,
      passwordSet: false,
      passwordHash: '',
      passwordSalt: '',
      createdBy: sanitizeText(actorName, 80) || 'Admin',
      createdAt: now,
      updatedAt: now,
    });
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Yangi ofitsiant qo‘shildi',
      details: `${cleanName} uchun ofitsiant hisobi yaratildi.`,
    });
  });

  return id;
}

export async function setWaiterFirstPassword(waiter: Waiter, password: string): Promise<void> {
  const { hash, salt } = await hashPasswordLocally(password);
  const now = Date.now();
  updatePosDatabase((db) => {
    const target = db.waiters.find((w) => w.id === waiter.id);
    if (!target) {
      throw new Error('Ofitsiant hisobi topilmadi.');
    }
    target.passwordSet = true;
    target.passwordHash = hash;
    target.passwordSalt = salt;
    target.updatedAt = now;

    appendAuditEntry(db.auditLogs, {
      actorRole: 'OFITSIANT',
      actorName: waiter.name,
      actorUid: waiter.id,
      action: 'Ofitsiant paroli o‘rnatildi',
      details: `${waiter.name} birinchi kirishda shaxsiy parolini o‘rnatdi.`,
    });
  });
}

export async function updateWaiterStatus(
  waiter: Waiter,
  updates: { isActive?: boolean; isBlocked?: boolean; resetPassword?: boolean },
  actorName: string
): Promise<void> {
  const now = Date.now();
  updatePosDatabase((db) => {
    const target = db.waiters.find((w) => w.id === waiter.id);
    if (!target) return;

    if (typeof updates.isActive === 'boolean') target.isActive = updates.isActive;
    if (typeof updates.isBlocked === 'boolean') target.isBlocked = updates.isBlocked;
    if (updates.resetPassword) {
      target.passwordSet = false;
      target.passwordHash = '';
      target.passwordSalt = '';
    }
    target.updatedAt = now;

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Ofitsiant holati o‘zgartirildi',
      details: `${waiter.name}: faol=${target.isActive}, blok=${target.isBlocked}${updates.resetPassword ? ', parol tiklandi' : ''}`,
    });
  });
}

export async function deleteWaiterAccount(waiter: Waiter, actorName: string): Promise<void> {
  updatePosDatabase((db) => {
    db.waiters = db.waiters.filter((w) => w.id !== waiter.id);
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Ofitsiant o‘chirildi',
      details: `${waiter.name} hisobi tizimdan o‘chirildi.`,
    });
  });
}

export async function createCategory(
  name: string,
  sortOrder: number,
  actorName: string
): Promise<string> {
  const cleanName = sanitizeText(name, 60);
  if (!cleanName) throw new Error('Kategoriya nomini kiriting.');
  const id = generateSafeId('cat');
  const now = Date.now();

  updatePosDatabase((db) => {
    db.categories.push({
      id,
      cafeId: CAFE_ID,
      name: cleanName,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : 99,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Yangi kategoriya yaratildi',
      details: `"${cleanName}" menyu kategoriyasi qo‘shildi.`,
    });
  });

  return id;
}

export async function updateCategory(
  category: Category,
  updates: { name?: string; sortOrder?: number; isActive?: boolean },
  actorName: string
): Promise<void> {
  const nextName =
    typeof updates.name === 'string' ? sanitizeText(updates.name, 60) : category.name;
  if (!nextName) throw new Error('Kategoriya nomi bo‘sh bo‘lishi mumkin emas.');
  const now = Date.now();

  updatePosDatabase((db) => {
    const target = db.categories.find((c) => c.id === category.id);
    if (!target) return;

    target.name = nextName;
    target.sortOrder =
      typeof updates.sortOrder === 'number' && Number.isFinite(updates.sortOrder)
        ? updates.sortOrder
        : target.sortOrder;
    target.isActive = typeof updates.isActive === 'boolean' ? updates.isActive : target.isActive;
    target.updatedAt = now;

    // Keep dishes in sync when category is renamed
    for (const d of db.dishes) {
      if (d.categoryId === category.id) {
        d.categoryName = nextName;
      }
    }

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Kategoriya yangilandi',
      details: `"${nextName}" kategoriyasi tahrirlandi.`,
    });
  });
}

export async function removeCategory(category: Category, actorName: string): Promise<void> {
  updatePosDatabase((db) => {
    db.categories = db.categories.filter((c) => c.id !== category.id);
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Kategoriya o‘chirildi',
      details: `"${category.name}" kategoriyasi o‘chirildi.`,
    });
  });
}

export async function saveDish(
  params: {
    id?: string;
    name: string;
    description: string;
    price: number;
    category: Category;
    imageUrl: string;
    isAvailable: boolean;
  },
  actorName: string
): Promise<string> {
  const cleanName = sanitizeText(params.name, 100);
  const cleanDesc = sanitizeText(params.description, 300);
  const price = Math.max(0, Math.round(Number(params.price) || 0));

  if (!cleanName) throw new Error('Taom nomini kiriting.');
  if (price < 0) throw new Error('Narx manfiy bo‘lishi mumkin emas.');

  const isEdit = Boolean(params.id);
  const id = params.id || generateSafeId('dish');
  const now = Date.now();

  updatePosDatabase((db) => {
    const existing = db.dishes.find((d) => d.id === id);
    if (isEdit && existing) {
      existing.name = cleanName;
      existing.description = cleanDesc;
      existing.price = price;
      existing.categoryId = params.category.id;
      existing.categoryName = sanitizeText(params.category.name, 60);
      existing.imageUrl = params.imageUrl.slice(0, 250000);
      existing.isAvailable = params.isAvailable;
      existing.updatedBy = sanitizeText(actorName, 80) || 'Admin';
      existing.updatedAt = now;
    } else {
      db.dishes.push({
        id,
        cafeId: CAFE_ID,
        name: cleanName,
        description: cleanDesc,
        price,
        categoryId: params.category.id,
        categoryName: sanitizeText(params.category.name, 60),
        imageUrl: params.imageUrl.slice(0, 250000),
        isAvailable: params.isAvailable,
        updatedBy: sanitizeText(actorName, 80) || 'Admin',
        createdAt: now,
        updatedAt: now,
      });
    }

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: isEdit ? 'Taom tahrirlandi' : 'Yangi taom qo‘shildi',
      details: `"${cleanName}" — ${price.toLocaleString('uz-UZ')} so‘m (${params.isAvailable ? 'Mavjud' : 'To‘xtatilgan'})`,
    });
  });

  return id;
}

export async function toggleDishAvailability(dish: Dish, actorName: string): Promise<void> {
  const now = Date.now();
  const nextVal = !dish.isAvailable;
  updatePosDatabase((db) => {
    const target = db.dishes.find((d) => d.id === dish.id);
    if (!target) return;
    target.isAvailable = nextVal;
    target.updatedBy = sanitizeText(actorName, 80) || 'Admin';
    target.updatedAt = now;

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: nextVal ? 'Taom sotuvga qaytarildi' : 'Taom vaqtincha to‘xtatildi',
      details: `"${dish.name}" holati o‘zgartirildi.`,
    });
  });
}

export async function removeDish(dish: Dish, actorName: string): Promise<void> {
  updatePosDatabase((db) => {
    db.dishes = db.dishes.filter((d) => d.id !== dish.id);
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Taom o‘chirildi',
      details: `"${dish.name}" menyudan o‘chirildi.`,
    });
  });
}

// ==========================================
// ROOMS & TABLES CRUD
// ==========================================

export async function saveRoom(
  params: {
    id?: string;
    name: string;
    imageUrl: string;
    isActive: boolean;
    sortOrder: number;
    initialTableCount?: number;
  },
  actorName: string
): Promise<string> {
  const cleanName = sanitizeText(params.name, 80);
  if (!cleanName) throw new Error('Xona nomini kiriting.');

  const isEdit = Boolean(params.id);
  const id = params.id || generateSafeId('room');
  const now = Date.now();

  updatePosDatabase((db) => {
    const existing = db.rooms.find((r) => r.id === id);
    if (isEdit && existing) {
      existing.name = cleanName;
      existing.imageUrl = params.imageUrl.slice(0, 250000);
      existing.isActive = params.isActive;
      existing.sortOrder = Number.isFinite(params.sortOrder) ? params.sortOrder : 1;
      existing.updatedAt = now;

      for (const tbl of db.tables) {
        if (tbl.roomId === id) {
          tbl.roomName = cleanName;
        }
      }
    } else {
      db.rooms.push({
        id,
        cafeId: CAFE_ID,
        name: cleanName,
        imageUrl: params.imageUrl.slice(0, 250000),
        isActive: params.isActive,
        sortOrder: Number.isFinite(params.sortOrder) ? params.sortOrder : 1,
        createdAt: now,
        updatedAt: now,
      });

      const count = Math.max(0, Math.min(30, Math.round(params.initialTableCount || 0)));
      for (let i = 1; i <= count; i++) {
        db.tables.push({
          id: generateSafeId('tbl'),
          cafeId: CAFE_ID,
          roomId: id,
          roomName: cleanName,
          name: `${i}-stol`,
          capacity: 4,
          isClosed: false,
          sortOrder: i,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: isEdit ? 'Xona tahrirlandi' : 'Yangi xona qo‘shildi',
      details: `"${cleanName}" xonasi saqlandi.`,
    });
  });

  return id;
}

export async function toggleRoomActive(room: Room, actorName: string): Promise<void> {
  const now = Date.now();
  const nextVal = !room.isActive;
  updatePosDatabase((db) => {
    const target = db.rooms.find((r) => r.id === room.id);
    if (!target) return;
    target.isActive = nextVal;
    target.updatedAt = now;

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: nextVal ? 'Xona faollashtirildi' : 'Xona nofaol qilindi',
      details: `"${room.name}" xonasi holati o‘zgartirildi.`,
    });
  });
}

export async function removeRoom(
  room: Room,
  roomTables: DiningTable[],
  actorName: string
): Promise<void> {
  updatePosDatabase((db) => {
    const tableIds = new Set(roomTables.map((t) => t.id));
    db.tables = db.tables.filter((t) => t.roomId !== room.id && !tableIds.has(t.id));
    db.rooms = db.rooms.filter((r) => r.id !== room.id);

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Xona o‘chirildi',
      details: `"${room.name}" xonasi va uning ${roomTables.length} ta stoli o‘chirildi.`,
    });
  });
}

export async function saveTable(
  params: {
    id?: string;
    room: Room;
    name: string;
    capacity: number;
    isClosed: boolean;
    sortOrder: number;
  },
  actorName: string
): Promise<string> {
  const cleanName = sanitizeText(params.name, 60);
  if (!cleanName) throw new Error('Stol nomini kiriting.');
  const capacity = Math.max(1, Math.min(50, Math.round(Number(params.capacity) || 4)));

  const isEdit = Boolean(params.id);
  const id = params.id || generateSafeId('tbl');
  const now = Date.now();

  updatePosDatabase((db) => {
    const existing = db.tables.find((t) => t.id === id);
    if (isEdit && existing) {
      existing.roomId = params.room.id;
      existing.roomName = sanitizeText(params.room.name, 80);
      existing.name = cleanName;
      existing.capacity = capacity;
      existing.isClosed = params.isClosed;
      existing.sortOrder = Number.isFinite(params.sortOrder) ? params.sortOrder : 1;
      existing.updatedAt = now;
    } else {
      db.tables.push({
        id,
        cafeId: CAFE_ID,
        roomId: params.room.id,
        roomName: sanitizeText(params.room.name, 80),
        name: cleanName,
        capacity,
        isClosed: params.isClosed,
        sortOrder: Number.isFinite(params.sortOrder) ? params.sortOrder : 1,
        createdAt: now,
        updatedAt: now,
      });
    }

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: isEdit ? 'Stol tahrirlandi' : 'Yangi stol qo‘shildi',
      details: `${params.room.name} · ${cleanName} (${capacity} kishilik)`,
    });
  });

  return id;
}

export async function toggleTableClosed(table: DiningTable, actorName: string): Promise<void> {
  const now = Date.now();
  const nextClosed = !table.isClosed;
  updatePosDatabase((db) => {
    const target = db.tables.find((t) => t.id === table.id);
    if (!target) return;
    target.isClosed = nextClosed;
    target.updatedAt = now;

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: nextClosed ? 'Stol yopildi' : 'Stol ochildi',
      details: `${table.roomName} · ${table.name}`,
    });
  });
}

export async function moveTableToRoom(
  table: DiningTable,
  targetRoom: Room,
  actorName: string
): Promise<void> {
  const now = Date.now();
  updatePosDatabase((db) => {
    const target = db.tables.find((t) => t.id === table.id);
    if (!target) return;
    target.roomId = targetRoom.id;
    target.roomName = sanitizeText(targetRoom.name, 80);
    target.updatedAt = now;

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Stol boshqa xonaga ko‘chirildi',
      details: `${table.name}: "${table.roomName}" -> "${targetRoom.name}"`,
    });
  });
}

export async function removeTable(table: DiningTable, actorName: string): Promise<void> {
  updatePosDatabase((db) => {
    db.tables = db.tables.filter((t) => t.id !== table.id);
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Stol o‘chirildi',
      details: `${table.roomName} · ${table.name} o‘chirildi.`,
    });
  });
}

// ==========================================
// ORDERS & TABLE SESSIONS
// ==========================================

export async function submitWaiterOrder(params: {
  clientRequestId: string;
  waiter: { id: string; name: string };
  tableNumber: string;
  roomId?: string;
  roomName?: string;
  tableId?: string;
  existingSessionId?: string;
  note: string;
  cart?: CartItem[];
  precomputedItems?: OrderItem[];
}): Promise<string> {
  // Snapshot unit prices at order creation time so later menu price changes never alter historical orders
  const items: OrderItem[] = params.precomputedItems
    ? params.precomputedItems
    : (params.cart || []).map((entry) => {
        const qty = Math.max(1, Math.min(200, Math.round(entry.quantity)));
        const unitPrice = Math.max(0, Math.round(entry.dish.price));
        return {
          dishId: entry.dish.id,
          dishName: sanitizeText(entry.dish.name, 100),
          unitPrice,
          quantity: qty,
          lineTotal: unitPrice * qty,
        };
      });

  if (items.length === 0) {
    throw new Error('Buyurtma savatchasi bo‘sh.');
  }
  if (items.length > 50) {
    throw new Error('Bitta buyurtmada ko‘pi bilan 50 xil taom bo‘lishi mumkin.');
  }

  const orderId = params.clientRequestId;
  const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const historyId = generateSafeId('hist');
  const orderNumber = generateOrderNumber();
  const now = Date.now();

  return updatePosDatabase((db) => {
    const existingOrder = db.orders.find((o) => o.id === orderId);
    if (existingOrder) {
      return existingOrder.orderNumber;
    }

    let resolvedSessionId: string | undefined;

    if (params.roomId && params.tableId) {
      let activeSession: TableSession | undefined;

      if (params.existingSessionId) {
        activeSession = db.tableSessions.find(
          (s) => s.id === params.existingSessionId && s.status === 'Band'
        );
      }

      if (!activeSession) {
        activeSession = db.tableSessions.find(
          (s) => s.tableId === params.tableId && s.status === 'Band'
        );
      }

      if (activeSession) {
        resolvedSessionId = activeSession.id;
        activeSession.orderCount += 1;
        activeSession.totalAmount += totalAmount;
        activeSession.waiterId = params.waiter.id;
        activeSession.waiterName = sanitizeText(params.waiter.name, 80);
        activeSession.updatedAt = now;
      } else {
        resolvedSessionId = generateSafeId('ts');
        db.tableSessions.unshift({
          id: resolvedSessionId,
          cafeId: CAFE_ID,
          roomId: params.roomId,
          roomName: sanitizeText(params.roomName || 'Zal', 80),
          tableId: params.tableId,
          tableName: sanitizeText(params.tableNumber || 'Stol', 60),
          status: 'Band',
          waiterId: params.waiter.id,
          waiterName: sanitizeText(params.waiter.name, 80),
          orderCount: 1,
          totalAmount,
          paidAmount: 0,
          closedAtMillis: 0,
          openedAt: now,
          updatedAt: now,
        });
      }
    }

    const newOrder: Order = {
      id: orderId,
      cafeId: CAFE_ID,
      orderNumber,
      clientRequestId: orderId,
      waiterId: params.waiter.id,
      waiterName: sanitizeText(params.waiter.name, 80),
      tableNumber: sanitizeText(params.tableNumber || 'Zal', 32),
      note: sanitizeText(params.note, 300),
      items,
      totalAmount,
      status: 'Yangi',
      paymentMethod: 'None',
      paymentStatus: "To'lanmagan",
      paidAtMillis: 0,
      createdByUid: params.waiter.id,
      createdAt: now,
      updatedAt: now,
    };

    if (params.roomId) newOrder.roomId = params.roomId;
    if (params.roomName) newOrder.roomName = sanitizeText(params.roomName, 80);
    if (params.tableId) newOrder.tableId = params.tableId;
    if (resolvedSessionId) newOrder.tableSessionId = resolvedSessionId;

    db.orders.unshift(newOrder);

    const historyEntry: OrderHistoryEntry = {
      id: historyId,
      orderId,
      cafeId: CAFE_ID,
      action: 'Buyurtma yaratildi',
      fromStatus: '',
      toStatus: 'Yangi',
      actorRole: 'OFITSIANT',
      actorName: sanitizeText(params.waiter.name, 80),
      actorUid: params.waiter.id,
      note: sanitizeText(
        params.note ||
          `${params.roomName ? `${params.roomName} · ` : ''}Stol: ${params.tableNumber || 'Zal'}`,
        300
      ),
      createdAt: now,
    };

    db.orderHistory[orderId] = [historyEntry, ...(db.orderHistory[orderId] || [])];

    return orderNumber;
  });
}

export async function updateOrderByAdmin(params: {
  order: Order;
  newStatus?: OrderStatus;
  paymentMethod?: PaymentMethod;
  confirmDigitalPayment?: boolean;
  note?: string;
  actorName: string;
}): Promise<void> {
  const { order } = params;
  const nextStatus = params.newStatus ?? order.status;
  let nextPaymentMethod = params.paymentMethod ?? order.paymentMethod;
  let nextPaymentStatus: PaymentStatus = order.paymentStatus;
  let nextPaidAtMillis = order.paidAtMillis;

  // Enforce Click/Payme non-auto-paid rule unless Admin explicitly confirms settlement or uses Cash/Card
  if (params.paymentMethod) {
    if (params.paymentMethod === 'Naqd pul' || params.paymentMethod === 'Plastik karta') {
      nextPaymentStatus = "To'landi";
      nextPaidAtMillis = Date.now();
    } else if (params.paymentMethod === 'Click' || params.paymentMethod === 'Payme') {
      nextPaymentStatus = params.confirmDigitalPayment ? "To'landi" : 'Kutilmoqda';
      if (params.confirmDigitalPayment) {
        nextPaidAtMillis = Date.now();
      }
    } else {
      nextPaymentStatus = "To'lanmagan";
    }
  }

  let finalStatus = nextStatus;
  if (nextPaymentStatus === "To'landi" && finalStatus !== 'Bekor qilindi') {
    finalStatus = "To'landi";
  }

  if (finalStatus === 'Bekor qilindi') {
    nextPaymentStatus = "To'lanmagan";
    nextPaymentMethod = 'None';
    nextPaidAtMillis = 0;
  }

  const historyId = generateSafeId('hist');
  const actionParts: string[] = [];
  if (finalStatus !== order.status) {
    actionParts.push(`Holat: ${order.status} -> ${finalStatus}`);
  }
  if (nextPaymentMethod !== order.paymentMethod || nextPaymentStatus !== order.paymentStatus) {
    actionParts.push(`To‘lov: ${nextPaymentMethod} (${nextPaymentStatus})`);
  }
  const actionSummary = sanitizeText(actionParts.join(' · ') || 'Buyurtma tahrirlandi', 80);
  const now = Date.now();

  updatePosDatabase((db) => {
    const target = db.orders.find((o) => o.id === order.id);
    if (!target) return;

    target.status = finalStatus;
    target.paymentMethod = nextPaymentMethod;
    target.paymentStatus = nextPaymentStatus;
    target.paidAtMillis = nextPaidAtMillis;
    target.note = sanitizeText(params.note ?? order.note, 300);
    target.updatedAt = now;

    const entry: OrderHistoryEntry = {
      id: historyId,
      orderId: order.id,
      cafeId: CAFE_ID,
      action: actionSummary,
      fromStatus: order.status,
      toStatus: finalStatus,
      actorRole: 'ADMIN',
      actorName: sanitizeText(params.actorName, 80),
      actorUid: 'local_admin',
      note: sanitizeText(params.note || '', 300),
      createdAt: now,
    };
    db.orderHistory[order.id] = [entry, ...(db.orderHistory[order.id] || [])];

    // Sync parent TableSession so table returns to Bo'sh automatically once all session orders are closed
    if (order.tableSessionId && (finalStatus === "To'landi" || finalStatus === 'Bekor qilindi')) {
      const session = db.tableSessions.find((s) => s.id === order.tableSessionId);
      if (session) {
        const sessionOrders = db.orders.filter(
          (o) => o.tableSessionId === order.tableSessionId
        );
        const activeLeft = sessionOrders.filter(
          (o) => o.status !== "To'landi" && o.status !== 'Bekor qilindi'
        );
        const validOrders = sessionOrders.filter((o) => o.status !== 'Bekor qilindi');
        const totalSum = validOrders.reduce((s, o) => s + o.totalAmount, 0);
        const paidSum = validOrders
          .filter((o) => o.paymentStatus === "To'landi")
          .reduce((s, o) => s + o.totalAmount, 0);

        session.status = activeLeft.length === 0 ? 'Yopilgan' : 'Band';
        session.orderCount = validOrders.length;
        session.totalAmount = totalSum;
        session.paidAmount = paidSum;
        session.closedAtMillis = activeLeft.length === 0 ? now : 0;
        session.updatedAt = now;
      }
    }

    if (finalStatus === 'Bekor qilindi' || nextPaymentStatus === "To'landi") {
      appendAuditEntry(db.auditLogs, {
        actorRole: 'ADMIN',
        actorName: params.actorName,
        action:
          finalStatus === 'Bekor qilindi'
            ? 'Buyurtma bekor qilindi'
            : 'Buyurtma to‘lovi qabul qilindi',
        details: `${order.orderNumber} (${order.waiterName}) — ${order.totalAmount.toLocaleString('uz-UZ')} so‘m · ${nextPaymentMethod}`,
      });
    }
  });
}

export async function settleTableSessionOrders(params: {
  session: TableSession | null;
  activeOrders: Order[];
  paymentMethod: PaymentMethod;
  confirmDigitalPayment?: boolean;
  actorName: string;
}): Promise<void> {
  if (params.activeOrders.length === 0) return;

  const isImmediatePaid =
    params.paymentMethod === 'Naqd pul' ||
    params.paymentMethod === 'Plastik karta' ||
    ((params.paymentMethod === 'Click' || params.paymentMethod === 'Payme') &&
      Boolean(params.confirmDigitalPayment));

  const nextPaymentStatus: PaymentStatus = isImmediatePaid
    ? "To'landi"
    : params.paymentMethod === 'Click' || params.paymentMethod === 'Payme'
      ? 'Kutilmoqda'
      : "To'lanmagan";

  const now = Date.now();
  const paidAtMillis = isImmediatePaid ? now : 0;

  updatePosDatabase((db) => {
    let totalSettled = 0;

    for (const activeOrd of params.activeOrders) {
      totalSettled += activeOrd.totalAmount;
      const target = db.orders.find((o) => o.id === activeOrd.id);
      if (!target) continue;

      const nextStatus: OrderStatus = isImmediatePaid ? "To'landi" : target.status;
      const prevStatus = target.status;

      target.status = nextStatus;
      target.paymentMethod = params.paymentMethod;
      target.paymentStatus = nextPaymentStatus;
      target.paidAtMillis = paidAtMillis;
      target.updatedAt = now;

      const histEntry: OrderHistoryEntry = {
        id: generateSafeId('hist'),
        orderId: target.id,
        cafeId: CAFE_ID,
        action: `Stol hisobi: ${params.paymentMethod} (${nextPaymentStatus})`,
        fromStatus: prevStatus,
        toStatus: nextStatus,
        actorRole: 'ADMIN',
        actorName: sanitizeText(params.actorName, 80),
        actorUid: 'local_admin',
        note: 'Stol monitoringi orqali hisob-kitob qilindi',
        createdAt: now,
      };
      db.orderHistory[target.id] = [histEntry, ...(db.orderHistory[target.id] || [])];
    }

    if (params.session && isImmediatePaid) {
      const targetSession = db.tableSessions.find((s) => s.id === params.session?.id);
      if (targetSession) {
        targetSession.status = 'Yopilgan';
        targetSession.paidAmount = targetSession.paidAmount + totalSettled;
        targetSession.closedAtMillis = now;
        targetSession.updatedAt = now;
      }
    }

    if (isImmediatePaid) {
      appendAuditEntry(db.auditLogs, {
        actorRole: 'ADMIN',
        actorName: params.actorName,
        action: 'Stol hisobi yopildi',
        details: `${params.activeOrders[0]?.roomName || ''} ${params.activeOrders[0]?.tableNumber || ''} (${params.activeOrders.length} ta buyurtma) — ${totalSettled.toLocaleString('uz-UZ')} so‘m · ${params.paymentMethod}`,
      });
    }
  });
}

export async function fetchOrderHistory(orderId: string): Promise<OrderHistoryEntry[]> {
  const db = loadPosDatabase();
  const entries = db.orderHistory[orderId] || [];
  return [...entries].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 30);
}

export async function createExpense(
  params: {
    title: string;
    amount: number;
    category: ExpenseCategory;
    expenseDate: string;
    note: string;
  },
  actorName: string
): Promise<string> {
  const id = generateSafeId('exp');
  const amount = Math.round(Number(params.amount) || 0);
  if (amount <= 0) throw new Error('Xarajat summasi 0 dan katta bo‘lishi kerak.');
  const now = Date.now();

  updatePosDatabase((db) => {
    const newExpense: Expense = {
      id,
      cafeId: CAFE_ID,
      title: sanitizeText(params.title, 120),
      amount,
      category: params.category,
      expenseDate: params.expenseDate,
      note: sanitizeText(params.note, 300),
      createdByUid: 'local_admin',
      createdAt: now,
      updatedAt: now,
    };
    db.expenses.unshift(newExpense);

    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Xarajat kiritildi',
      details: `${sanitizeText(params.title, 60)} (${params.category}): ${amount.toLocaleString('uz-UZ')} so‘m`,
    });
  });

  return id;
}

export async function deleteExpense(expense: Expense, actorName: string): Promise<void> {
  updatePosDatabase((db) => {
    db.expenses = db.expenses.filter((e) => e.id !== expense.id);
    appendAuditEntry(db.auditLogs, {
      actorRole: 'ADMIN',
      actorName,
      action: 'Xarajat o‘chirildi',
      details: `${expense.title}: ${expense.amount.toLocaleString('uz-UZ')} so‘m`,
    });
  });
}
