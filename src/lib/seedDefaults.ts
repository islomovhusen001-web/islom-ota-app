import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { CAFE_ID } from '../types/pos';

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
    description: "Sariq sabzi, no'xat, mayiz, sarimsoq va yumshoq mol go'shtidan tayyorlangan haqiqiy o'zbek oshi.",
    price: 48000,
    categoryId: 'cat_osh',
    categoryName: 'Osh',
    imageUrl: '/src/assets/images/dish_palov_1797503274139.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_qoy_shashlik',
    name: "Qo'y go'shtidan Jaz Kabob",
    description: "Ko'mirda pishirilgan barra qo'y go'shti, piyoz halqalari va sumak bilan tortiladi.",
    price: 54000,
    categoryId: 'cat_kabob',
    categoryName: 'Kaboblar',
    imageUrl: '/src/assets/images/dish_shashlik_1797503275783.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_qaynatma_shorva',
    name: "Qaynatma Sho'rva",
    description: "Suyakli qo'y go'shti, kartoshka, sabzi va ko'katlar bilan qaynatilgan shifobaxsh sho'rva.",
    price: 38000,
    categoryId: 'cat_shorva',
    categoryName: "Sho'rvalar",
    imageUrl: '/src/assets/images/dish_shorva_1797503275726.jpg',
    isAvailable: true,
  },
  {
    id: 'dish_achichuk',
    name: 'Achichuk Salati',
    description: 'Yangi uzilgan pishgan pomidor, qizil piyoz, achchiq qalampir va rayhon yaproqlari.',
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
    description: 'Qatlamali xamir, tabiiy asal va maydalangan xandon pista bilan pishirilgan shirinlik.',
    price: 24000,
    categoryId: 'cat_shirinlik',
    categoryName: 'Shirinliklar',
    imageUrl: '/src/assets/images/dish_tea_dessert_1797503275197.jpg',
    isAvailable: true,
  },
];

let initInFlight: Promise<void> | null = null;

export async function ensureInitialWorkspaceData(uid: string): Promise<void> {
  if (initInFlight) return initInFlight;

  initInFlight = (async () => {
    try {
      const cafeRef = doc(db, 'settings', 'cafe');
      const secRef = doc(db, 'settings', 'security');
      const [cafeSnap, secSnap, catSnap, roomSnap] = await Promise.all([
        getDoc(cafeRef),
        getDoc(secRef),
        getDocs(query(collection(db, 'categories'), where('cafeId', '==', CAFE_ID), limit(1))),
        getDocs(query(collection(db, 'rooms'), where('cafeId', '==', CAFE_ID), limit(1))),
      ]);

      const batch = writeBatch(db);
      let hasWrites = false;

      if (!cafeSnap.exists()) {
        batch.set(cafeRef, {
          cafeId: CAFE_ID,
          cafeName: 'ISLOM OTA',
          logoUrl: DEFAULT_LOGO_PATH,
          currency: "so'm",
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        hasWrites = true;
      }

      if (!secSnap.exists()) {
        batch.set(secRef, {
          cafeId: CAFE_ID,
          adminPasswordSet: false,
          adminPasswordHash: '',
          adminPasswordSalt: '',
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        hasWrites = true;
      }

      if (catSnap.empty) {
        for (const cat of DEFAULT_CATEGORIES) {
          batch.set(doc(db, 'categories', cat.id), {
            id: cat.id,
            cafeId: CAFE_ID,
            name: cat.name,
            sortOrder: cat.sortOrder,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        hasWrites = true;
      }

      if (roomSnap.empty) {
        for (const room of STARTER_ROOMS) {
          batch.set(doc(db, 'rooms', room.id), {
            id: room.id,
            cafeId: CAFE_ID,
            name: room.name,
            imageUrl: '',
            isActive: true,
            sortOrder: room.sortOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        hasWrites = true;
      }

      if (hasWrites) {
        await batch.commit();
      }

      if (catSnap.empty) {
        const dishBatch = writeBatch(db);
        for (const dish of STARTER_DISHES) {
          dishBatch.set(doc(db, 'dishes', dish.id), {
            id: dish.id,
            cafeId: CAFE_ID,
            name: dish.name,
            description: dish.description,
            price: dish.price,
            categoryId: dish.categoryId,
            categoryName: dish.categoryName,
            imageUrl: dish.imageUrl,
            isAvailable: dish.isAvailable,
            updatedBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await dishBatch.commit();
      }

      if (roomSnap.empty) {
        const tableBatch = writeBatch(db);
        for (const room of STARTER_ROOMS) {
          for (let i = 1; i <= room.tableCount; i++) {
            const tableId = `tbl_${room.id.replace('room_', '')}_${i}`;
            tableBatch.set(doc(db, 'tables', tableId), {
              id: tableId,
              cafeId: CAFE_ID,
              roomId: room.id,
              roomName: room.name,
              name: `${i}-stol`,
              capacity: room.defaultCapacity,
              isClosed: false,
              sortOrder: i,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
        await tableBatch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/cafe');
    } finally {
      initInFlight = null;
    }
  })();

  return initInFlight;
}
