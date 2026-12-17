import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Send,
  Sun,
  Moon,
  Lock,
  ClipboardList,
  UtensilsCrossed,
  Armchair,
  Users,
  Clock,
  WifiOff,
  Receipt,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { BrandMark, DishImage } from '../BrandMark';
import { PWAInstallButton } from '../PWAInstallButton';
import { formatCurrency, formatDateTime, generateSafeId, sanitizeText } from '../../lib/format';
import { computeTableRuntimeState, getTableStatusMeta } from '../../lib/tableStatus';
import { submitWaiterOrder } from '../../lib/posActions';
import { DiningTable, Dish, OrderItem, Room } from '../../types/pos';

type WaiterTab = 'TABLES' | 'MENU' | 'CART' | 'MY_ORDERS';

export function WaiterPosView() {
  const {
    cafeSettings,
    categories,
    dishes,
    rooms,
    tables,
    tableSessions,
    waiters,
    orders,
    posSession,
    theme,
    toggleTheme,
    lockPosSession,
    pushToast,
    isOnline,
    offlineQueue,
    queueOrderOffline,
    cancelOfflineQueuedOrder,
    syncOfflineQueue,
    syncingOffline,
  } = usePos();

  const [tab, setTab] = useState<WaiterTab>('TABLES');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [selectedCatId, setSelectedCatId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Store cart quantities by dishId so live price updates from Admin apply immediately
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({});
  const [orderNote, setOrderNote] = useState('');
  const [clientRequestId, setClientRequestId] = useState(() => generateSafeId('ord'));
  const [submitting, setSubmitting] = useState(false);

  const currentWaiter = waiters.find((w) => w.id === posSession?.waiterId);

  const activeRooms = useMemo(() => rooms.filter((r) => r.isActive), [rooms]);
  const activeCategories = useMemo(() => categories.filter((c) => c.isActive), [categories]);

  // Default to first active room
  useEffect(() => {
    if (activeRooms.length > 0 && !activeRooms.some((r) => r.id === selectedRoomId)) {
      setSelectedRoomId(activeRooms[0].id);
    }
  }, [activeRooms, selectedRoomId]);

  const currentRoom: Room | undefined =
    activeRooms.find((r) => r.id === selectedRoomId) || activeRooms[0];

  const roomTables = useMemo(() => {
    if (!currentRoom) return [];
    return tables.filter((t) => t.roomId === currentRoom.id);
  }, [tables, currentRoom]);

  const selectedTable: DiningTable | undefined = tables.find((t) => t.id === selectedTableId);
  const selectedTableRoom: Room | undefined = selectedTable
    ? rooms.find((r) => r.id === selectedTable.roomId)
    : undefined;

  const selectedTableRuntime = useMemo(() => {
    if (!selectedTable) return null;
    return computeTableRuntimeState(selectedTable, orders, tableSessions);
  }, [selectedTable, orders, tableSessions]);

  // Drop unavailable dishes if Admin pauses them
  useEffect(() => {
    setCartQuantities((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const dishId of Object.keys(next)) {
        const d = dishes.find((item) => item.id === dishId);
        if (!d || !d.isAvailable) {
          delete next[dishId];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [dishes]);

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dishes.filter((d) => {
      if (selectedCatId !== 'ALL' && d.categoryId !== selectedCatId) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dishes, selectedCatId, searchQuery]);

  const cartItems = useMemo(() => {
    const items: { dish: Dish; quantity: number }[] = [];
    for (const [dishId, qty] of Object.entries(cartQuantities)) {
      if (qty <= 0) continue;
      const dish = dishes.find((d) => d.id === dishId);
      if (dish) items.push({ dish, quantity: qty });
    }
    return items;
  }, [cartQuantities, dishes]);

  const cartTotalCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartItems]
  );

  const cartTotalAmount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.dish.price * entry.quantity, 0),
    [cartItems]
  );

  const myOrders = useMemo(() => {
    if (!currentWaiter) return [];
    return orders.filter((o) => o.waiterId === currentWaiter.id);
  }, [orders, currentWaiter]);

  const myOfflineQueue = useMemo(() => {
    if (!currentWaiter) return [];
    return offlineQueue.filter((q) => q.waiterId === currentWaiter.id);
  }, [offlineQueue, currentWaiter]);

  const addDish = (dish: Dish) => {
    if (!dish.isAvailable) return;
    setCartQuantities((prev) => ({
      ...prev,
      [dish.id]: (prev[dish.id] || 0) + 1,
    }));
  };

  const decDish = (dishId: string) => {
    setCartQuantities((prev) => {
      const nextQty = (prev[dishId] || 0) - 1;
      const copy = { ...prev };
      if (nextQty <= 0) {
        delete copy[dishId];
      } else {
        copy[dishId] = nextQty;
      }
      return copy;
    });
  };

  const removeDishFromCart = (dishId: string) => {
    setCartQuantities((prev) => {
      const copy = { ...prev };
      delete copy[dishId];
      return copy;
    });
  };

  const handleSelectTable = (table: DiningTable) => {
    if (table.isClosed) {
      pushToast({
        type: 'warning',
        title: `${table.name} yopilgan`,
        message: 'Ushbu stol vaqtincha yopilgan. Boshqa stol tanlang.',
      });
      return;
    }
    setSelectedTableId(table.id);
    setTab('MENU');
  };

  const handleConfirmOrder = async () => {
    if (!currentWaiter) {
      pushToast({ type: 'error', title: 'Ofitsiant hisobi topilmadi' });
      return;
    }
    if (!selectedTable || !selectedTableRoom) {
      pushToast({
        type: 'warning',
        title: 'Avval stol tanlang',
        message: 'Buyurtma yuborish uchun xona va stolni belgilang.',
      });
      setTab('TABLES');
      return;
    }
    if (cartItems.length === 0 || submitting) return;

    const existingSessionId = selectedTableRuntime?.activeSession?.id;

    // Explicit Offline Queue path when offline (never falsely confirm as sent)
    if (!isOnline) {
      const snapshotItems: OrderItem[] = cartItems.map((entry) => {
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

      queueOrderOffline({
        clientRequestId,
        waiterId: currentWaiter.id,
        waiterName: currentWaiter.name,
        roomId: selectedTableRoom.id,
        roomName: selectedTableRoom.name,
        tableId: selectedTable.id,
        tableName: selectedTable.name,
        existingSessionId,
        note: orderNote,
        items: snapshotItems,
        totalAmount: cartTotalAmount,
        createdAtIso: new Date().toISOString(),
      });

      setCartQuantities({});
      setOrderNote('');
      setClientRequestId(generateSafeId('ord'));
      setTab('MY_ORDERS');

      pushToast({
        type: 'warning',
        title: 'Oflayn navbatga saqlandi',
        message:
          'Internet yo‘qligi sababli buyurtma hali bulutga yuborilmadi. Aloqa tiklanganda avtomatik yuboriladi.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const orderNum = await submitWaiterOrder({
        clientRequestId,
        waiter: currentWaiter,
        roomId: selectedTableRoom.id,
        roomName: selectedTableRoom.name,
        tableId: selectedTable.id,
        tableNumber: selectedTable.name,
        existingSessionId,
        note: orderNote,
        cart: cartItems,
      });

      setCartQuantities({});
      setOrderNote('');
      setClientRequestId(generateSafeId('ord'));
      if (tab === 'CART') {
        setTab('MY_ORDERS');
      }

      pushToast({
        type: 'success',
        title: `Buyurtma tasdiqlandi: ${orderNum}`,
        message: `${selectedTableRoom.name} · ${selectedTable.name} hisobiga qo‘shildi.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Buyurtma yuborilmadi',
        message: err instanceof Error ? err.message : 'Xatolik yuz berdi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderCartContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            Savatcha ({cartTotalCount})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ofitsiant: {posSession?.displayName}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTab('TABLES')}
          className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-[11px] font-semibold text-[#C99A3B] cursor-pointer whitespace-nowrap"
        >
          {selectedTable ? 'Stolni almashtirish' : 'Stol tanlash'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Selected Room + Table Card */}
        {selectedTable && selectedTableRoom ? (
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#C99A3B]/50 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#C99A3B]">{selectedTableRoom.name}</p>
              {selectedTableRuntime && (
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {getTableStatusMeta(selectedTableRuntime.status).label}
                </span>
              )}
            </div>
            <p className="text-base font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              {selectedTable.name} ({selectedTable.capacity} kishi)
            </p>
            {selectedTableRuntime && selectedTableRuntime.orderCount > 0 && (
              <div className="pt-1.5 border-t border-[#E6DFD3] dark:border-[#1E3252] text-xs flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">
                  Avvalgi {selectedTableRuntime.orderCount} ta buyurtma hisobi:
                </span>
                <span className="font-mono-num font-bold text-[#0B172A] dark:text-[#D4AF37]">
                  {formatCurrency(selectedTableRuntime.totalAmount, cafeSettings.currency)}
                </span>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setTab('TABLES')}
            className="w-full p-4 rounded-2xl border-2 border-dashed border-[#C99A3B]/60 bg-[#FAF7F2] dark:bg-[#070F1D] text-center space-y-1 cursor-pointer"
          >
            <Armchair className="w-6 h-6 text-[#C99A3B] mx-auto" />
            <p className="text-xs font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              Xona va stol tanlanmagan
            </p>
            <p className="text-[11px] text-slate-500">Tanlash uchun bosing</p>
          </button>
        )}

        {cartItems.length === 0 ? (
          <div className="py-10 text-center">
            <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Savatcha bo‘sh. Menyudan taomlarni tanlab qo‘shing.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
            {cartItems.map(({ dish, quantity }) => (
              <div key={dish.id} className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#0B172A] dark:text-[#F5EFE6] truncate">
                    {dish.name}
                  </p>
                  <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                    {formatCurrency(dish.price, cafeSettings.currency)} × {quantity} ={' '}
                    <span className="font-semibold text-[#C99A3B]">
                      {formatCurrency(dish.price * quantity, cafeSettings.currency)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => decDish(dish.id)}
                    aria-label="Kamaytirish"
                    className="w-9 h-9 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm font-mono-num font-bold">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => addDish(dish)}
                    aria-label="Oshirish"
                    className="w-9 h-9 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeDishFromCart(dish.id)}
                    aria-label="O‘chirish"
                    className="w-9 h-9 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Buyurtmaga izoh
          </label>
          <textarea
            rows={2}
            value={orderNote}
            onChange={(e) => setOrderNote(e.target.value)}
            maxLength={300}
            placeholder="Masalan: Piyozsiz, tezroq tayyorlansin..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
          />
        </div>
      </div>

      <div className="p-4 border-t border-[#E6DFD3] dark:border-[#1E3252] bg-white dark:bg-[#0E1A2E] space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Yangi buyurtma summasi
            </span>
            <span className="text-xl font-bold font-mono-num text-[#0B172A] dark:text-[#F5EFE6]">
              {formatCurrency(cartTotalAmount, cafeSettings.currency)}
            </span>
          </div>
          {selectedTableRuntime && selectedTableRuntime.totalAmount > 0 && cartTotalAmount > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Stolning umumiy hisobi bo‘ladi:</span>
              <span className="font-mono-num font-bold text-[#C99A3B]">
                {formatCurrency(
                  selectedTableRuntime.totalAmount + cartTotalAmount,
                  cafeSettings.currency
                )}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={cartItems.length === 0 || submitting}
          onClick={handleConfirmOrder}
          className="w-full h-12 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
        >
          {!isOnline ? <WifiOff className="w-4 h-4" /> : <Send className="w-4 h-4" />}
          <span>
            {submitting
              ? 'Yuborilmoqda...'
              : !isOnline
                ? 'Oflayn navbatga saqlash'
                : selectedTableRuntime && selectedTableRuntime.orderCount > 0
                  ? 'Stolga qo‘shimcha buyurtma yuborish'
                  : 'Buyurtmani tasdiqlash'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#070F1D] flex flex-col">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0E1A2E]/95 backdrop-blur-md border-b border-[#E6DFD3] dark:border-[#1E3252] px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="sm" />
          <div className="min-w-0">
            <p className="font-display text-lg font-bold text-[#0B172A] dark:text-[#F5EFE6] truncate leading-tight">
              {cafeSettings.cafeName}
            </p>
            <p className="text-[11px] text-[#C99A3B] font-medium truncate">
              Ofitsiant: {posSession?.displayName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop Navigation Pills */}
          <div className="hidden lg:flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252]">
            <button
              type="button"
              onClick={() => setTab('TABLES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'TABLES'
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Xonalar va stollar
            </button>
            <button
              type="button"
              onClick={() => setTab('MENU')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'MENU'
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Menyu
            </button>
            <button
              type="button"
              onClick={() => setTab('MY_ORDERS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'MY_ORDERS'
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Buyurtmalarim ({myOrders.length + myOfflineQueue.length})
            </button>
          </div>

          <PWAInstallButton variant="compact" />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Mavzuni almashtirish"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-center cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={lockPosSession}
            aria-label="Chiqish"
            className="min-h-[40px] px-3 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-[#C99A3B]" />
            <span className="hidden sm:inline">Chiqish</span>
          </button>
        </div>
      </header>

      {/* Main Views */}
      {tab === 'TABLES' ? (
        <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                Xonalar va stollar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Yangi buyurtma ochish yoki faol stolga qo‘shimcha taom qo‘shish uchun stolni bosing
              </p>
            </div>
          </div>

          {/* Room Selector Strip */}
          {activeRooms.length === 0 ? (
            <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-8 text-center text-sm text-slate-500">
              Faol xonalar mavjud emas. Admin bilan bog‘laning.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {activeRooms.map((room) => {
                  const active = currentRoom?.id === room.id;
                  const countInRoom = tables.filter((t) => t.roomId === room.id).length;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
                        active
                          ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A] shadow-sm'
                          : 'bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-[#0B172A] dark:text-[#F5EFE6]'
                      }`}
                    >
                      {room.imageUrl && (
                        <img
                          src={room.imageUrl}
                          alt={room.name}
                          className="w-6 h-6 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <span>{room.name}</span>
                      <span className="font-mono-num opacity-75">({countInRoom})</span>
                    </button>
                  );
                })}
              </div>

              {/* Tables Grid for Selected Room */}
              {roomTables.length === 0 ? (
                <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-8 text-center text-sm text-slate-500">
                  Ushbu xonada stollar qo‘shilmagan.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {roomTables.map((table) => {
                    const rt = computeTableRuntimeState(table, orders, tableSessions);
                    const meta = getTableStatusMeta(rt.status);
                    const isSelected = selectedTableId === table.id;

                    return (
                      <button
                        key={table.id}
                        type="button"
                        onClick={() => handleSelectTable(table)}
                        className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[144px] ${
                          isSelected ? 'ring-2 ring-[#C99A3B] ring-offset-2 dark:ring-offset-[#070F1D]' : ''
                        } ${meta.cardBorderClass} ${meta.bgTintClass}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-lg font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                              {table.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                              <Users className="w-3.5 h-3.5" />
                              <span>{table.capacity} kishi</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                            <span className={`text-xs font-bold ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                          </div>
                        </div>

                        {rt.orderCount > 0 ? (
                          <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/10 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                                {rt.waiterName}
                              </span>
                              <span className="font-mono-num text-slate-500">
                                {rt.orderCount} ta buyurtma
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-[#C99A3B] font-semibold flex items-center gap-1">
                                <Plus className="w-3 h-3" />
                                <span>Yana qo‘shish</span>
                              </span>
                              <span className="text-sm font-bold font-mono-num text-[#0B172A] dark:text-[#D4AF37]">
                                {formatCurrency(rt.totalAmount, cafeSettings.currency)}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>
                              {rt.status === 'Yopilgan' ? 'Yopilgan' : 'Buyurtma olish'}
                            </span>
                            {rt.status !== 'Yopilgan' && <ArrowRight className="w-3.5 h-3.5" />}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      ) : tab === 'MENU' ? (
        <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 pb-24 lg:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Menu Grid Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Active Selected Table Banner */}
            <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-[#D4AF37] dark:text-[#0B172A] flex items-center justify-center shrink-0">
                  <Armchair className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B172A] dark:text-[#F5EFE6] truncate">
                    {selectedTable && selectedTableRoom
                      ? `${selectedTableRoom.name} · ${selectedTable.name}`
                      : 'Stol tanlanmagan'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedTableRuntime && selectedTableRuntime.orderCount > 0
                      ? `Faol hisob: ${selectedTableRuntime.orderCount} ta buyurtma · ${formatCurrency(selectedTableRuntime.totalAmount, cafeSettings.currency)}`
                      : 'Buyurtma stolga avtomatik biriktiriladi'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('TABLES')}
                className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold text-[#C99A3B] cursor-pointer"
              >
                {selectedTable ? 'O‘zgartirish' : 'Stol tanlash'}
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Taom qidirish..."
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCatId('ALL')}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  selectedCatId === 'ALL'
                    ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                    : 'bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252]'
                }`}
              >
                Barchasi
              </button>
              {activeCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    selectedCatId === cat.id
                      ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                      : 'bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {filteredDishes.length === 0 ? (
              <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-8 text-center text-sm text-slate-500">
                Ushbu bo‘limda taom topilmadi.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredDishes.map((dish) => {
                  const qty = cartQuantities[dish.id] || 0;
                  return (
                    <div
                      key={dish.id}
                      className={`bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden flex flex-col justify-between ${
                        !dish.isAvailable ? 'opacity-60' : ''
                      }`}
                    >
                      <div>
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#0B172A]">
                          <DishImage src={dish.imageUrl} alt={dish.name} />
                        </div>
                        <div className="p-3.5">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {dish.categoryName}
                            {!dish.isAvailable && ' · Tugagan'}
                          </p>
                          <h3 className="text-base font-bold text-[#0B172A] dark:text-[#F5EFE6] mt-0.5">
                            {dish.name}
                          </h3>
                          <p className="text-base font-bold font-mono-num text-[#C99A3B] mt-2">
                            {formatCurrency(dish.price, cafeSettings.currency)}
                          </p>
                        </div>
                      </div>

                      <div className="p-3.5 pt-0">
                        {!dish.isAvailable ? (
                          <div className="h-11 rounded-xl bg-slate-100 dark:bg-[#070F1D] text-slate-400 text-xs font-semibold flex items-center justify-center">
                            Vaqtincha mavjud emas
                          </div>
                        ) : qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => addDish(dish)}
                            className="w-full h-11 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Savatchaga qo‘shish</span>
                          </button>
                        ) : (
                          <div className="flex items-center justify-between gap-2 h-11 px-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#C99A3B]">
                            <button
                              type="button"
                              onClick={() => decDish(dish.id)}
                              aria-label="Kamaytirish"
                              className="w-9 h-9 rounded-lg bg-white dark:bg-[#0E1A2E] flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-mono-num font-bold text-sm">{qty} ta</span>
                            <button
                              type="button"
                              onClick={() => addDish(dish)}
                              aria-label="Oshirish"
                              className="w-9 h-9 rounded-lg bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Cart Panel */}
          <aside className="hidden lg:block lg:col-span-4">
            <div className="sticky top-20 bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden max-h-[calc(100vh-6rem)] flex flex-col">
              {renderCartContent()}
            </div>
          </aside>
        </div>
      ) : tab === 'CART' ? (
        <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-4 pb-24 lg:pb-8">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
            {renderCartContent()}
          </div>
        </div>
      ) : (
        <div className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              Mening buyurtmalarim
            </h2>
            {myOfflineQueue.length > 0 && isOnline && (
              <button
                type="button"
                onClick={syncOfflineQueue}
                disabled={syncingOffline}
                className="px-3.5 py-2 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
                <span>Navbatni yuborish</span>
              </button>
            )}
          </div>

          {/* Pending Offline Queue Items (explicitly marked unconfirmed) */}
          {myOfflineQueue.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Navbatdagi buyurtmalar (Hali tasdiqlanmagan — internet kutilmoqda)</span>
              </p>
              {myOfflineQueue.map((q) => (
                <div
                  key={q.clientRequestId}
                  className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800/60 rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                        {q.roomName} · {q.tableName}
                      </p>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        Navbatda (Yuborilmagan) · {new Date(q.createdAtIso).toLocaleTimeString('uz-UZ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => cancelOfflineQueuedOrder(q.clientRequestId)}
                      className="text-xs text-rose-600 font-semibold cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    {q.items.map((it, i) => (
                      <div key={i} className="flex justify-between font-mono-num">
                        <span>
                          {it.dishName} × {it.quantity}
                        </span>
                        <span>{formatCurrency(it.lineTotal, cafeSettings.currency)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-amber-200/70 dark:border-amber-800/40 text-xs font-bold">
                    <span>Jami</span>
                    <span className="font-mono-num">
                      {formatCurrency(q.totalAmount, cafeSettings.currency)}
                    </span>
                  </div>
                  {q.lastError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      Xatolik: {q.lastError}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {myOrders.length === 0 && myOfflineQueue.length === 0 ? (
            <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-8 text-center text-sm text-slate-500">
              Siz hali buyurtma yaratmagansiz.
            </div>
          ) : (
            <div className="space-y-3">
              {myOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono-num font-bold text-base text-[#0B172A] dark:text-[#F5EFE6]">
                        {order.orderNumber} · {order.roomName ? `${order.roomName} · ` : ''}
                        {order.tableNumber}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {order.waiterName} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        order.status === "To'landi"
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : order.status === 'Bekor qilindi'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[#C99A3B]'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 border-t border-[#E6DFD3]/60 dark:border-[#1E3252] pt-2.5">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between font-mono-num">
                        <span>
                          {item.dishName} × {item.quantity}
                        </span>
                        <span>{formatCurrency(item.lineTotal, cafeSettings.currency)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E6DFD3]/60 dark:border-[#1E3252] pt-2.5">
                    <span className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-[#C99A3B]" />
                      <span>{order.note ? `Izoh: ${order.note}` : 'Umumiy summa'}</span>
                    </span>
                    <span className="text-base font-bold font-mono-num text-[#0B172A] dark:text-[#F5EFE6]">
                      {formatCurrency(order.totalAmount, cafeSettings.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Ofitsiant pastki menyusi"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0E1A2E]/95 backdrop-blur-md border-t border-[#E6DFD3] dark:border-[#1E3252] px-2 py-1.5 grid grid-cols-4 gap-1"
      >
        <button
          type="button"
          onClick={() => setTab('TABLES')}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            tab === 'TABLES'
              ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Armchair className="w-4 h-4" />
          <span>Xonalar</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('MENU')}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            tab === 'MENU'
              ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <UtensilsCrossed className="w-4 h-4" />
          <span>Menyu</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('CART')}
          className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            tab === 'CART'
              ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Savatcha{cartTotalCount > 0 ? ` (${cartTotalCount})` : ''}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('MY_ORDERS')}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            tab === 'MY_ORDERS'
              ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>
            Buyurtma ({myOrders.length + myOfflineQueue.length})
          </span>
        </button>
      </nav>
    </div>
  );
}
