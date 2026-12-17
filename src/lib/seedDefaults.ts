import {
  AuditLog,
  CAFE_ID,
  CafeSettings,
  Category,
  DiningTable,
  Dish,
  Expense,
  Order,
  OrderHistoryEntry,
  Room,
  SecuritySettings,
  TableSession,
  Waiter,
} from '../types/pos';

export const DEFAULT_LOGO_PATH = '/src/assets/images/islom_ota_logo_1797503275613.jpg';

export const DISH_GALLERY_PRESETS = [
  { label: 'Toshkent Osh', url: '/src/assets/images/dish_palov_1797503274139.jpg' },
  { label: 'Qo‘y go‘shti kabob', url: '/src/assets/images/dish_shashlik_1797503275783.jpg' },
  { label: 'Qaynatma sho‘rva', url: '/src/assets/images/dish_shorva_1797503275726.jpg' },
  { label: 'Achichuk salat', url: '/src/assets/images/dish_salad_1797503275826.jpg' },
  { label: 'Ko‘k choy va pahlava', url: '/src/assets/images/dish_tea_dessert_1797503275197.jpg' },
];

export const DEFAULT_CATEGORIES = [
  { id: 'cat_milliy', name: 'Milliy taomlar', sortOrder: 1 },
  { id: 'cat_osh', name: 'Osh', sortOrder: 2 },
  { id: 'cat_shorva', name: "Sho'rvalar", sortOrder: 3 },
  { id: 'cat_kabob', name: 'Kaboblar', sortOrder: 4 },
  { id: 'cat_salat', name: 'Salatlar', sortOrder: 5 },
  { id: 'cat_ichimlik', name: 'Ichimliklar', sortOrder: 6 },
  { id: 'cat_shirinlik', name: 'Shirinliklar', sortOrder: 7 },
  { id: 'cat_boshqa', name: 'Boshqa taomlar', sortOrder: 8 },
];

export const STARTER_ROOMS = [
  { id: 'room_1zal', name: '1-zal', sortOrder: 1, tableCount: 5, defaultCapacity: 4 },
  { id: 'room_2zal', name: '2-zal', sortOrder: 2, tableCount: 4, defaultCapacity: 4 },
  { id: 'room_oilaviy', name: 'Oilaviy xona', sortOrder: 3, tableCount: 2, defaultCapacity: 8 },
  { id: 'room_vip', name: 'VIP xona', sortOrder: 4, tableCount: 2, defaultCapacity: 10 },
  { id: 'room_ayvon', name: 'Yozgi ayvon', sortOrder: 5, tableCount: 3, defaultCapacity: 6 },
  { id: 'room_ochiq', name: 'Ochiq maydon', sortOrder: 6, tableCount: 3, defaultCapacity: 4 },
];

export const STARTER_DISHES = [
  {
    id: 'dish_toshkent_osh',
    name: "Toshkent To'y Oshi",
    description:
      "Sariq sabzi, no'xat, mayiz, sarimsoq va yumshoq mol go'shtidan tayyorlangan haqiqiy o'zbek oshi.",
    price: 48000,
    categoryId: 'cat_osh',
    categoryName: 'Osh',
    imageUrl: '/src/assets/images/dish_palov_1797503274139.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_qoy_shashlik',
    name: "Qo'y go'shtidan Jaz Kabob",
    description:
      "Ko'mirda pishirilgan barra qo'y go'shti, piyoz halqalari va sumak bilan tortiladi.",
    price: 54000,
    categoryId: 'cat_kabob',
    categoryName: 'Kaboblar',
    imageUrl: '/src/assets/images/dish_shashlik_1797503275783.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_qaynatma_shorva',
    name: "Qaynatma Sho'rva",
    description:
      "Suyakli qo'y go'shti, kartoshka, sabzi va ko'katlar bilan qaynatilgan shifobaxsh sho'rva.",
    price: 38000,
    categoryId: 'cat_shorva',
    categoryName: "Sho'rvalar",
    imageUrl: '/src/assets/images/dish_shorva_1797503275726.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_achichuk',
    name: 'Achichuk Salati',
    description:
      'Yangi uzilgan pishgan pomidor, qizil piyoz, achchiq qalampir va rayhon yaproqlari.',
    price: 18000,
    categoryId: 'cat_salat',
    categoryName: 'Salatlar',
    imageUrl: '/src/assets/images/dish_salad_1797503275826.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_qozon_kabob',
    name: 'Qozon Kabob',
    description: "Qozonda tillarang qilib qovurilgan qo'y qovurg'asi va kartoshka.",
    price: 62000,
    categoryId: 'cat_milliy',
    categoryName: 'Milliy taomlar',
    imageUrl: '/src/assets/images/dish_shashlik_1797503275783.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_kok_choy',
    name: "Ko'k Choy (Choynak)",
    description: "An'anaviy chinni choynakda damlangan sarxil ko'k choy.",
    price: 10000,
    categoryId: 'cat_ichimlik',
    categoryName: 'Ichimliklar',
    imageUrl: '/src/assets/images/dish_tea_dessert_1797503275197.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_pahlava',
    name: 'Pista va Asalli Pahlava',
    description:
      'Qatlamali xamir, tabiiy asal va maydalangan xandon pista bilan pishirilgan shirinlik.',
    price: 24000,
    categoryId: 'cat_shirinlik',
    categoryName: 'Shirinliklar',
    imageUrl: '/src/assets/images/dish_tea_dessert_1797503275197.jpg',
    isAvailable: true,
  },
];

export interface PosDatabase {
  cafeSettings: CafeSettings;
  securitySettings: SecuritySettings;
  waiters: Waiter[];
  categories: Category[];
  dishes: Dish[];
  rooms: Room[];
  tables: DiningTable[];
  tableSessions: TableSession[];
  orders: Order[];
  orderHistory: Record<string, OrderHistoryEntry[]>;
  expenses: Expense[];
  auditLogs: AuditLog[];
}

export function createSeedDatabase(): PosDatabase {
  const now = Date.now();

  const cafeSettings: CafeSettings = {
    cafeId: CAFE_ID,
    cafeName: 'ISLOM OTA',
    logoUrl: DEFAULT_LOGO_PATH,
    currency: "so'm",
    updatedBy: 'Tizim',
    updatedAt: now,
  };

  const securitySettings: SecuritySettings = {
    cafeId: CAFE_ID,
    adminPasswordSet: false,
    adminPasswordHash: '',
    adminPasswordSalt: '',
    updatedBy: 'Tizim',
    updatedAt: now,
  };

  const categories: Category[] = DEFAULT_CATEGORIES.map((c) => ({
    id: c.id,
    cafeId: CAFE_ID,
    name: c.name,
    sortOrder: c.sortOrder,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }));

  const dishes: Dish[] = STARTER_DISHES.map((d) => ({
    id: d.id,
    cafeId: CAFE_ID,
    name: d.name,
    description: d.description,
    price: d.price,
    categoryId: d.categoryId,
    categoryName: d.categoryName,
    imageUrl: d.imageUrl,
    isAvailable: d.isAvailable,
    updatedBy: 'Tizim',
    createdAt: now,
    updatedAt: now,
  }));

  const rooms: Room[] = STARTER_ROOMS.map((r) => ({
    id: r.id,
    cafeId: CAFE_ID,
    name: r.name,
    imageUrl: '',
    isActive: true,
    sortOrder: r.sortOrder,
    createdAt: now,
    updatedAt: now,
  }));

  const tables: DiningTable[] = [];
  for (const r of STARTER_ROOMS) {
    for (let i = 1; i <= r.tableCount; i++) {
      tables.push({
        id: `tbl_${r.id.replace('room_', '')}_${i}`,
        cafeId: CAFE_ID,
        roomId: r.id,
        roomName: r.name,
        name: `${i}-stol`,
        capacity: r.defaultCapacity,
        isClosed: false,
        sortOrder: i,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return {
    cafeSettings,
    securitySettings,
    waiters: [],
    categories,
    dishes,
    rooms,
    tables,
    tableSessions: [],
    orders: [],
    orderHistory: {},
    expenses: [],
    auditLogs: [],
  };
}
