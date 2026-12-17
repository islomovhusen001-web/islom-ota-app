export const CAFE_ID = 'islom_ota';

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
  updatedAt?: number;
}

export interface SecuritySettings {
  cafeId: string;
  adminPasswordSet: boolean;
  adminPasswordHash: string;
  adminPasswordSalt: string;
  updatedBy: string;
  updatedAt?: number;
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
  createdAt?: number;
  updatedAt?: number;
}

export interface Category {
  id: string;
  cafeId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: number;
  updatedAt?: number;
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
  createdAt?: number;
  updatedAt?: number;
}

export interface Room {
  id: string;
  cafeId: string;
  name: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: number;
  updatedAt?: number;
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
  createdAt?: number;
  updatedAt?: number;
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
  openedAt?: number;
  updatedAt?: number;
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
  createdAt?: number;
  updatedAt?: number;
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
  createdAt?: number;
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
  createdAt?: number;
  updatedAt?: number;
}

export interface AuditLog {
  id: string;
  cafeId: string;
  actorRole: ActorRole;
  actorName: string;
  actorUid: string;
  action: string;
  details: string;
  createdAt?: number;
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
