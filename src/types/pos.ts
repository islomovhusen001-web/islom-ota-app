import { Timestamp } from 'firebase/firestore';

export const CAFE_ID = 'islom_ota';
export const ROOT_ADMIN_EMAIL = 'islomovhusen001@gmail.com';

export type OrderStatus =
  | 'Yangi'
  | 'Tayyorlanmoqda'
  | 'Tayyor'
  | 'Yetkazildi'
  | "To'landi"
  | 'Bekor qilindi';

export type PaymentMethod = 'None' | 'Naqd pul' | 'Plastik karta' | 'Click' | 'Payme';

export type PaymentStatus = "To'lanmagan" | 'Kutilmoqda' | "To'landi";

export type TableVisualStatus =
  | "Bo'sh"
  | 'Band'
  | 'Buyurtma kutilmoqda'
  | 'Buyurtma tayyor'
  | 'Yopilgan';

export type ExpenseCategory =
  | 'Mahsulot xaridi'
  | 'Ishchilar maoshi'
  | 'Ijara'
  | 'Elektr energiyasi'
  | 'Gaz'
  | 'Suv'
  | 'Boshqa xarajatlar';

export type ActorRole = 'ADMIN' | 'OFITSIANT' | 'TIZIM';

export interface CafeSettings {
  cafeId: string;
  cafeName: string;
  logoUrl: string;
  currency: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface SecuritySettings {
  cafeId: string;
  adminPasswordSet: boolean;
  adminPasswordHash: string;
  adminPasswordSalt: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface Waiter {
  id: string;
  cafeId: string;
  name: string;
  isActive: boolean;
  isBlocked: boolean;
  passwordSet: boolean;
  passwordHash: string;
  passwordSalt: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  id: string;
  cafeId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Dish {
  id: string;
  cafeId: string;
  name: string;
  description: string;
  price: number;
  categoryId: string;
  categoryName: string;
  imageUrl: string;
  isAvailable: boolean;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Room {
  id: string;
  cafeId: string;
  name: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DiningTable {
  id: string;
  cafeId: string;
  roomId: string;
  roomName: string;
  name: string;
  capacity: number;
  isClosed: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TableSession {
  id: string;
  cafeId: string;
  roomId: string;
  roomName: string;
  tableId: string;
  tableName: string;
  status: 'Band' | 'Yopilgan';
  waiterId: string;
  waiterName: string;
  orderCount: number;
  totalAmount: number;
  paidAmount: number;
  closedAtMillis: number;
  openedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderItem {
  dishId: string;
  dishName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  cafeId: string;
  orderNumber: string;
  clientRequestId: string;
  waiterId: string;
  waiterName: string;
  roomId?: string;
  roomName?: string;
  tableId?: string;
  tableSessionId?: string;
  tableNumber: string;
  note: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paidAtMillis: number;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OfflineQueuedOrder {
  clientRequestId: string;
  waiterId: string;
  waiterName: string;
  roomId: string;
  roomName: string;
  tableId: string;
  tableName: string;
  existingSessionId?: string;
  note: string;
  items: OrderItem[];
  totalAmount: number;
  createdAtIso: string;
  lastError?: string;
}

export interface OrderHistoryEntry {
  id: string;
  orderId: string;
  cafeId: string;
  action: string;
  fromStatus: string;
  toStatus: string;
  actorRole: ActorRole;
  actorName: string;
  actorUid: string;
  note: string;
  createdAt?: Timestamp;
}

export interface Expense {
  id: string;
  cafeId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  expenseDate: string; // YYYY-MM-DD
  note: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  cafeId: string;
  actorRole: ActorRole;
  actorName: string;
  actorUid: string;
  action: string;
  details: string;
  createdAt?: Timestamp;
}

export interface TerminalInvite {
  id: string;
  cafeId: string;
  code: string;
  label: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface PosSession {
  role: 'ADMIN' | 'OFITSIANT';
  waiterId?: string;
  displayName: string;
}

export interface CartItem {
  dish: Dish;
  quantity: number;
}
