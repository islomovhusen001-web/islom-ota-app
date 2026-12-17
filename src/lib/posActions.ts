import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
  getDocs,
  query,
  collection,
  orderBy,
  limit,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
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
import { hashPasswordOnServer } from './securityApi';

function getCurrentUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Foydalanuvchi tizimga kirmagan.');
  return uid;
}

export async function writeAuditLog(params: {
  actorRole: ActorRole;
  actorName: string;
  action: string;
  details: string;
}): Promise<void> {
  const uid = getCurrentUid();
  const id = generateSafeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      cafeId: CAFE_ID,
      actorRole: params.actorRole,
      actorName: sanitizeText(params.actorName, 80) || 'Tizim',
      actorUid: uid,
      action: sanitizeText(params.action, 100),
      details: sanitizeText(params.details, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${id}`);
  }
}

export async function setAdminPassword(newPassword: string, actorName: string): Promise<void> {
  const uid = getCurrentUid();
  const { hash, salt } = await hashPasswordOnServer(newPassword);
  try {
    await setDoc(
      doc(db, 'settings', 'security'),
      {
        cafeId: CAFE_ID,
        adminPasswordSet: true,
        adminPasswordHash: hash,
        adminPasswordSalt: salt,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Admin paroli yangilandi',
      details: 'Xavfsizlik sozlamalarida admin paroli muvaffaqiyatli o‘zgartirildi.',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'settings/security');
  }
}

export async function updateCafeBranding(params: {
  cafeName: string;
  logoUrl: string;
  currency?: string;
  actorName: string;
}): Promise<void> {
  const uid = getCurrentUid();
  try {
    await setDoc(
      doc(db, 'settings', 'cafe'),
      {
        cafeId: CAFE_ID,
        cafeName: sanitizeText(params.cafeName, 80) || 'ISLOM OTA',
        logoUrl: params.logoUrl.slice(0, 250000),
        currency: sanitizeText(params.currency || "so'm", 16),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName: params.actorName,
      action: 'Kafe ma’lumotlari yangilandi',
      details: `Kafe nomi "${sanitizeText(params.cafeName, 80)}" etib saqlandi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'settings/cafe');
  }
}

export async function createWaiterAccount(name: string, actorName: string): Promise<string> {
  const uid = getCurrentUid();
  const cleanName = sanitizeText(name, 80);
  if (cleanName.length < 2) {
    throw new Error('Ofitsiant ismi kamida 2 ta harf bo‘lishi kerak.');
  }
  const id = generateSafeId('w');
  try {
    await setDoc(doc(db, 'waiters', id), {
      id,
      cafeId: CAFE_ID,
      name: cleanName,
      isActive: true,
      isBlocked: false,
      passwordSet: false,
      passwordHash: '',
      passwordSalt: '',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Yangi ofitsiant qo‘shildi',
      details: `${cleanName} uchun ofitsiant hisobi yaratildi.`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `waiters/${id}`);
  }
}

export async function setWaiterFirstPassword(waiter: Waiter, password: string): Promise<void> {
  const { hash, salt } = await hashPasswordOnServer(password);
  try {
    await updateDoc(doc(db, 'waiters', waiter.id), {
      passwordSet: true,
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'OFITSIANT',
      actorName: waiter.name,
      action: 'Ofitsiant paroli o‘rnatildi',
      details: `${waiter.name} birinchi kirishda shaxsiy parolini o‘rnatdi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `waiters/${waiter.id}`);
  }
}

export async function updateWaiterStatus(
  waiter: Waiter,
  updates: { isActive?: boolean; isBlocked?: boolean; resetPassword?: boolean },
  actorName: string
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.isActive === 'boolean') payload.isActive = updates.isActive;
  if (typeof updates.isBlocked === 'boolean') payload.isBlocked = updates.isBlocked;
  if (updates.resetPassword) {
    payload.passwordSet = false;
    payload.passwordHash = '';
    payload.passwordSalt = '';
  }

  try {
    await updateDoc(doc(db, 'waiters', waiter.id), payload);
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Ofitsiant holati o‘zgartirildi',
      details: `${waiter.name}: faol=${updates.isActive ?? waiter.isActive}, blok=${updates.isBlocked ?? waiter.isBlocked}${updates.resetPassword ? ', parol tiklandi' : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `waiters/${waiter.id}`);
  }
}

export async function deleteWaiterAccount(waiter: Waiter, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'waiters', waiter.id));
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Ofitsiant o‘chirildi',
      details: `${waiter.name} hisobi tizimdan o‘chirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `waiters/${waiter.id}`);
  }
}

export async function createCategory(
  name: string,
  sortOrder: number,
  actorName: string
): Promise<string> {
  const cleanName = sanitizeText(name, 60);
  if (!cleanName) throw new Error('Kategoriya nomini kiriting.');
  const id = generateSafeId('cat');
  try {
    await setDoc(doc(db, 'categories', id), {
      id,
      cafeId: CAFE_ID,
      name: cleanName,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : 99,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Yangi kategoriya yaratildi',
      details: `"${cleanName}" menyu kategoriyasi qo‘shildi.`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${id}`);
  }
}

export async function updateCategory(
  category: Category,
  updates: { name?: string; sortOrder?: number; isActive?: boolean },
  actorName: string
): Promise<void> {
  const nextName =
    typeof updates.name === 'string' ? sanitizeText(updates.name, 60) : category.name;
  if (!nextName) throw new Error('Kategoriya nomi bo‘sh bo‘lishi mumkin emas.');

  try {
    await updateDoc(doc(db, 'categories', category.id), {
      name: nextName,
      sortOrder:
        typeof updates.sortOrder === 'number' && Number.isFinite(updates.sortOrder)
          ? updates.sortOrder
          : category.sortOrder,
      isActive: typeof updates.isActive === 'boolean' ? updates.isActive : category.isActive,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Kategoriya yangilandi',
      details: `"${nextName}" kategoriyasi tahrirlandi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `categories/${category.id}`);
  }
}

export async function removeCategory(category: Category, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', category.id));
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Kategoriya o‘chirildi',
      details: `"${category.name}" kategoriyasi o‘chirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${category.id}`);
  }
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
  const uid = getCurrentUid();
  const cleanName = sanitizeText(params.name, 100);
  const cleanDesc = sanitizeText(params.description, 300);
  const price = Math.max(0, Math.round(Number(params.price) || 0));

  if (!cleanName) throw new Error('Taom nomini kiriting.');
  if (price < 0) throw new Error('Narx manfiy bo‘lishi mumkin emas.');

  const isEdit = Boolean(params.id);
  const id = params.id || generateSafeId('dish');

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'dishes', id), {
        name: cleanName,
        description: cleanDesc,
        price,
        categoryId: params.category.id,
        categoryName: sanitizeText(params.category.name, 60),
        imageUrl: params.imageUrl.slice(0, 250000),
        isAvailable: params.isAvailable,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'dishes', id), {
        id,
        cafeId: CAFE_ID,
        name: cleanName,
        description: cleanDesc,
        price,
        categoryId: params.category.id,
        categoryName: sanitizeText(params.category.name, 60),
        imageUrl: params.imageUrl.slice(0, 250000),
        isAvailable: params.isAvailable,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: isEdit ? 'Taom tahrirlandi' : 'Yangi taom qo‘shildi',
      details: `"${cleanName}" — ${price.toLocaleString('uz-UZ')} so‘m (${params.isAvailable ? 'Mavjud' : 'To‘xtatilgan'})`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isEdit ? OperationType.UPDATE : OperationType.CREATE,
      `dishes/${id}`
    );
  }
}

export async function toggleDishAvailability(dish: Dish, actorName: string): Promise<void> {
  const uid = getCurrentUid();
  const nextVal = !dish.isAvailable;
  try {
    await updateDoc(doc(db, 'dishes', dish.id), {
      isAvailable: nextVal,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: nextVal ? 'Taom sotuvga qaytarildi' : 'Taom vaqtincha to‘xtatildi',
      details: `"${dish.name}" holati o‘zgartirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dishes/${dish.id}`);
  }
}

export async function removeDish(dish: Dish, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dishes', dish.id));
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Taom o‘chirildi',
      details: `"${dish.name}" menyudan o‘chirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dishes/${dish.id}`);
  }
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

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'rooms', id), {
        name: cleanName,
        imageUrl: params.imageUrl.slice(0, 250000),
        isActive: params.isActive,
        sortOrder: Number.isFinite(params.sortOrder) ? params.sortOrder : 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(doc(db, 'rooms', id), {
        id,
        cafeId: CAFE_ID,
        name: cleanName,
        imageUrl: params.imageUrl.slice(0, 250000),
        isActive: params.isActive,
        sortOrder: Number.isFinite(params.sortOrder) ? params.sortOrder : 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const count = Math.max(0, Math.min(30, Math.round(params.initialTableCount || 0)));
      for (let i = 1; i <= count; i++) {
        const tblId = generateSafeId('tbl');
        batch.set(doc(db, 'tables', tblId), {
          id: tblId,
          cafeId: CAFE_ID,
          roomId: id,
          roomName: cleanName,
          name: `${i}-stol`,
          capacity: 4,
          isClosed: false,
          sortOrder: i,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    }

    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: isEdit ? 'Xona tahrirlandi' : 'Yangi xona qo‘shildi',
      details: `"${cleanName}" xonasi saqlandi.`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isEdit ? OperationType.UPDATE : OperationType.CREATE,
      `rooms/${id}`
    );
  }
}

export async function toggleRoomActive(room: Room, actorName: string): Promise<void> {
  try {
    const nextVal = !room.isActive;
    await updateDoc(doc(db, 'rooms', room.id), {
      isActive: nextVal,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: nextVal ? 'Xona faollashtirildi' : 'Xona nofaol qilindi',
      details: `"${room.name}" xonasi holati o‘zgartirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${room.id}`);
  }
}

export async function removeRoom(
  room: Room,
  roomTables: DiningTable[],
  actorName: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const t of roomTables) {
      batch.delete(doc(db, 'tables', t.id));
    }
    batch.delete(doc(db, 'rooms', room.id));
    await batch.commit();

    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Xona o‘chirildi',
      details: `"${room.name}" xonasi va uning ${roomTables.length} ta stoli o‘chirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${room.id}`);
  }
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

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'tables', id), {
        roomId: params.room.id,
        roomName: sanitizeText(params.room.name, 80),
        name: cleanName,
        capacity,
        isClosed: params.isClosed,
        sortOrder: Number.isFinite(params.sortOrder) ? params.sortOrder : 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'tables', id), {
        id,
        cafeId: CAFE_ID,
        roomId: params.room.id,
        roomName: sanitizeText(params.room.name, 80),
        name: cleanName,
        capacity,
        isClosed: params.isClosed,
        sortOrder: Number.isFinite(params.sortOrder) ? params.sortOrder : 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: isEdit ? 'Stol tahrirlandi' : 'Yangi stol qo‘shildi',
      details: `${params.room.name} · ${cleanName} (${capacity} kishilik)`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isEdit ? OperationType.UPDATE : OperationType.CREATE,
      `tables/${id}`
    );
  }
}

export async function toggleTableClosed(table: DiningTable, actorName: string): Promise<void> {
  try {
    const nextClosed = !table.isClosed;
    await updateDoc(doc(db, 'tables', table.id), {
      isClosed: nextClosed,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: nextClosed ? 'Stol yopildi' : 'Stol ochildi',
      details: `${table.roomName} · ${table.name}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tables/${table.id}`);
  }
}

export async function moveTableToRoom(
  table: DiningTable,
  targetRoom: Room,
  actorName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tables', table.id), {
      roomId: targetRoom.id,
      roomName: sanitizeText(targetRoom.name, 80),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Stol boshqa xonaga ko‘chirildi',
      details: `${table.name}: "${table.roomName}" -> "${targetRoom.name}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tables/${table.id}`);
  }
}

export async function removeTable(table: DiningTable, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tables', table.id));
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Stol o‘chirildi',
      details: `${table.roomName} · ${table.name} o‘chirildi.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tables/${table.id}`);
  }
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
  const uid = getCurrentUid();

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

  // Idempotency guard: never create duplicate order if offline retry already succeeded
  try {
    const existingOrderSnap = await getDoc(doc(db, 'orders', orderId));
    if (existingOrderSnap.exists()) {
      return (existingOrderSnap.data() as Order).orderNumber;
    }
  } catch {
    // Proceed cleanly to write
  }

  const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const historyId = generateSafeId('hist');
  const orderNumber = generateOrderNumber();

  try {
    const batch = writeBatch(db);
    let resolvedSessionId: string | undefined;

    if (params.roomId && params.tableId) {
      let activeSession: TableSession | null = null;

      if (params.existingSessionId) {
        const sSnap = await getDoc(doc(db, 'tableSessions', params.existingSessionId));
        if (sSnap.exists() && (sSnap.data() as TableSession).status === 'Band') {
          activeSession = sSnap.data() as TableSession;
        }
      }

      if (!activeSession) {
        // Query with cafeId filter to respect firestore.rules list rule without composite index
        const sessionsSnap = await getDocs(
          query(collection(db, 'tableSessions'), where('cafeId', '==', CAFE_ID), limit(200))
        );
        const match = sessionsSnap.docs
          .map((d) => d.data() as TableSession)
          .find((s) => s.tableId === params.tableId && s.status === 'Band');
        if (match) {
          activeSession = match;
        }
      }

      if (activeSession) {
        resolvedSessionId = activeSession.id;
        batch.update(doc(db, 'tableSessions', activeSession.id), {
          orderCount: activeSession.orderCount + 1,
          totalAmount: activeSession.totalAmount + totalAmount,
          waiterId: params.waiter.id,
          waiterName: sanitizeText(params.waiter.name, 80),
          updatedAt: serverTimestamp(),
        });
      } else {
        resolvedSessionId = generateSafeId('ts');
        batch.set(doc(db, 'tableSessions', resolvedSessionId), {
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
          openedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const orderRef = doc(db, 'orders', orderId);
    const historyRef = doc(db, 'orders', orderId, 'history', historyId);

    const orderPayload: Record<string, unknown> = {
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
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (params.roomId) orderPayload.roomId = params.roomId;
    if (params.roomName) orderPayload.roomName = sanitizeText(params.roomName, 80);
    if (params.tableId) orderPayload.tableId = params.tableId;
    if (resolvedSessionId) orderPayload.tableSessionId = resolvedSessionId;

    batch.set(orderRef, orderPayload);

    batch.set(historyRef, {
      id: historyId,
      orderId,
      cafeId: CAFE_ID,
      action: 'Buyurtma yaratildi',
      fromStatus: '',
      toStatus: 'Yangi',
      actorRole: 'OFITSIANT',
      actorName: sanitizeText(params.waiter.name, 80),
      actorUid: uid,
      note: sanitizeText(
        params.note ||
          `${params.roomName ? `${params.roomName} · ` : ''}Stol: ${params.tableNumber || 'Zal'}`,
        300
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return orderNumber;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function updateOrderByAdmin(params: {
  order: Order;
  newStatus?: OrderStatus;
  paymentMethod?: PaymentMethod;
  confirmDigitalPayment?: boolean;
  note?: string;
  actorName: string;
}): Promise<void> {
  const uid = getCurrentUid();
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

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: finalStatus,
      paymentMethod: nextPaymentMethod,
      paymentStatus: nextPaymentStatus,
      paidAtMillis: nextPaidAtMillis,
      note: sanitizeText(params.note ?? order.note, 300),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'orders', order.id, 'history', historyId), {
      id: historyId,
      orderId: order.id,
      cafeId: CAFE_ID,
      action: actionSummary,
      fromStatus: order.status,
      toStatus: finalStatus,
      actorRole: 'ADMIN',
      actorName: sanitizeText(params.actorName, 80),
      actorUid: uid,
      note: sanitizeText(params.note || '', 300),
      createdAt: serverTimestamp(),
    });

    // Sync parent TableSession so table returns to Bo'sh automatically once all session orders are closed
    if (order.tableSessionId && (finalStatus === "To'landi" || finalStatus === 'Bekor qilindi')) {
      const sessionSnap = await getDoc(doc(db, 'tableSessions', order.tableSessionId));
      if (sessionSnap.exists()) {
        const ordersSnap = await getDocs(
          query(collection(db, 'orders'), where('cafeId', '==', CAFE_ID), limit(300))
        );
        const sessionOrders = ordersSnap.docs
          .map((d) => d.data() as Order)
          .filter((o) => o.tableSessionId === order.tableSessionId)
          .map((o) =>
            o.id === order.id
              ? { ...o, status: finalStatus, paymentStatus: nextPaymentStatus }
              : o
          );

        const activeLeft = sessionOrders.filter(
          (o) => o.status !== "To'landi" && o.status !== 'Bekor qilindi'
        );
        const validOrders = sessionOrders.filter((o) => o.status !== 'Bekor qilindi');
        const totalSum = validOrders.reduce((s, o) => s + o.totalAmount, 0);
        const paidSum = validOrders
          .filter((o) => o.paymentStatus === "To'landi")
          .reduce((s, o) => s + o.totalAmount, 0);

        batch.update(doc(db, 'tableSessions', order.tableSessionId), {
          status: activeLeft.length === 0 ? 'Yopilgan' : 'Band',
          orderCount: validOrders.length,
          totalAmount: totalSum,
          paidAmount: paidSum,
          closedAtMillis: activeLeft.length === 0 ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    if (finalStatus === 'Bekor qilindi' || nextPaymentStatus === "To'landi") {
      await writeAuditLog({
        actorRole: 'ADMIN',
        actorName: params.actorName,
        action:
          finalStatus === 'Bekor qilindi'
            ? 'Buyurtma bekor qilindi'
            : 'Buyurtma to‘lovi qabul qilindi',
        details: `${order.orderNumber} (${order.waiterName}) — ${order.totalAmount.toLocaleString('uz-UZ')} so‘m · ${nextPaymentMethod}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function settleTableSessionOrders(params: {
  session: TableSession | null;
  activeOrders: Order[];
  paymentMethod: PaymentMethod;
  confirmDigitalPayment?: boolean;
  actorName: string;
}): Promise<void> {
  const uid = getCurrentUid();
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

  const nowMs = isImmediatePaid ? Date.now() : 0;

  try {
    const batch = writeBatch(db);
    let totalSettled = 0;

    for (const order of params.activeOrders) {
      totalSettled += order.totalAmount;
      const nextStatus: OrderStatus = isImmediatePaid ? "To'landi" : order.status;

      batch.update(doc(db, 'orders', order.id), {
        status: nextStatus,
        paymentMethod: params.paymentMethod,
        paymentStatus: nextPaymentStatus,
        paidAtMillis: nowMs,
        updatedAt: serverTimestamp(),
      });

      const histId = generateSafeId('hist');
      batch.set(doc(db, 'orders', order.id, 'history', histId), {
        id: histId,
        orderId: order.id,
        cafeId: CAFE_ID,
        action: `Stol hisobi: ${params.paymentMethod} (${nextPaymentStatus})`,
        fromStatus: order.status,
        toStatus: nextStatus,
        actorRole: 'ADMIN',
        actorName: sanitizeText(params.actorName, 80),
        actorUid: uid,
        note: 'Stol monitoringi orqali hisob-kitob qilindi',
        createdAt: serverTimestamp(),
      });
    }

    if (params.session && isImmediatePaid) {
      batch.update(doc(db, 'tableSessions', params.session.id), {
        status: 'Yopilgan',
        paidAmount: params.session.paidAmount + totalSettled,
        closedAtMillis: Date.now(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    if (isImmediatePaid) {
      await writeAuditLog({
        actorRole: 'ADMIN',
        actorName: params.actorName,
        action: 'Stol hisobi yopildi',
        details: `${params.activeOrders[0]?.roomName || ''} ${params.activeOrders[0]?.tableNumber || ''} (${params.activeOrders.length} ta buyurtma) — ${totalSettled.toLocaleString('uz-UZ')} so‘m · ${params.paymentMethod}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'orders/batch-settle');
  }
}

export async function fetchOrderHistory(orderId: string): Promise<OrderHistoryEntry[]> {
  try {
    const q = query(
      collection(db, 'orders', orderId, 'history'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderHistoryEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/history`);
  }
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
  const uid = getCurrentUid();
  const id = generateSafeId('exp');
  const amount = Math.round(Number(params.amount) || 0);
  if (amount <= 0) throw new Error('Xarajat summasi 0 dan katta bo‘lishi kerak.');

  try {
    await setDoc(doc(db, 'expenses', id), {
      id,
      cafeId: CAFE_ID,
      title: sanitizeText(params.title, 120),
      amount,
      category: params.category,
      expenseDate: params.expenseDate,
      note: sanitizeText(params.note, 300),
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Xarajat kiritildi',
      details: `${sanitizeText(params.title, 60)} (${params.category}): ${amount.toLocaleString('uz-UZ')} so‘m`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expenses/${id}`);
  }
}

export async function deleteExpense(expense: Expense, actorName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', expense.id));
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Xarajat o‘chirildi',
      details: `${expense.title}: ${expense.amount.toLocaleString('uz-UZ')} so‘m`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `expenses/${expense.id}`);
  }
}

export async function createTerminalInvite(label: string, actorName: string): Promise<string> {
  const uid = getCurrentUid();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const code = `OTA-${rand}`;
  try {
    await setDoc(doc(db, 'terminalInvites', code), {
      id: code,
      cafeId: CAFE_ID,
      code,
      label: sanitizeText(label || 'Ofitsiant telefoni', 80),
      isActive: true,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorName,
      action: 'Yangi terminal kodi yaratildi',
      details: `Kod: ${code} (${label})`,
    });
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `terminalInvites/${code}`);
  }
}

export async function toggleTerminalInvite(code: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'terminalInvites', code), {
      isActive,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `terminalInvites/${code}`);
  }
}
