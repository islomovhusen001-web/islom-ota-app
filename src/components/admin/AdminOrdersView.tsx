import React, { useMemo, useState } from 'react';
import {
  Search,
  Banknote,
  CreditCard,
  Smartphone,
  History,
  XCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatCurrency, formatDateTime, getTimestampMillis, toLocalDateKey } from '../../lib/format';
import { fetchOrderHistory, updateOrderByAdmin } from '../../lib/posActions';
import { Order, OrderHistoryEntry, OrderStatus, PaymentMethod } from '../../types/pos';

const ORDER_STATUSES: OrderStatus[] = [
  'Yangi',
  'Tayyorlanmoqda',
  'Tayyor',
  'Yetkazildi',
  "To'landi",
  'Bekor qilindi',
];

export function AdminOrdersView() {
  const { orders, waiters, cafeSettings, posSession, pushToast } = usePos();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [waiterFilter, setWaiterFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK'>('ALL');

  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [historyEntries, setHistoryEntries] = useState<OrderHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [updatingOrder, setUpdatingOrder] = useState(false);

  const actorName = posSession?.displayName || 'Admin';

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterday);
    const weekAgoMs = now.getTime() - 7 * 86400000;
    const q = searchQuery.trim().toLowerCase();

    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (waiterFilter !== 'ALL' && o.waiterId !== waiterFilter) return false;

      const ms = getTimestampMillis(o.createdAt);
      if (dateFilter === 'TODAY' && ms > 0 && toLocalDateKey(new Date(ms)) !== todayKey) return false;
      if (dateFilter === 'YESTERDAY' && ms > 0 && toLocalDateKey(new Date(ms)) !== yesterdayKey) {
        return false;
      }
      if (dateFilter === 'WEEK' && ms > 0 && ms < weekAgoMs) return false;

      if (q) {
        const matchesMeta =
          o.orderNumber.toLowerCase().includes(q) ||
          o.waiterName.toLowerCase().includes(q) ||
          o.tableNumber.toLowerCase().includes(q) ||
          (o.roomName || '').toLowerCase().includes(q);
        const matchesDish = o.items.some((item) => item.dishName.toLowerCase().includes(q));
        if (!matchesMeta && !matchesDish) return false;
      }

      return true;
    });
  }, [orders, statusFilter, waiterFilter, dateFilter, searchQuery]);

  // Keep modal synced with real-time order updates
  const selectedOrder = activeOrder
    ? orders.find((o) => o.id === activeOrder.id) || activeOrder
    : null;

  const openOrderModal = async (order: Order) => {
    setActiveOrder(order);
    setLoadingHistory(true);
    try {
      const hist = await fetchOrderHistory(order.id);
      setHistoryEntries(hist);
    } catch {
      setHistoryEntries([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setUpdatingOrder(true);
    try {
      await updateOrderByAdmin({
        order,
        newStatus: nextStatus,
        actorName,
      });
      const hist = await fetchOrderHistory(order.id);
      setHistoryEntries(hist);
      pushToast({ type: 'success', title: `Buyurtma holati: ${nextStatus}` });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Yangilab bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handlePayment = async (
    order: Order,
    method: PaymentMethod,
    confirmDigitalPayment = false
  ) => {
    setUpdatingOrder(true);
    try {
      await updateOrderByAdmin({
        order,
        paymentMethod: method,
        confirmDigitalPayment,
        actorName,
      });
      const hist = await fetchOrderHistory(order.id);
      setHistoryEntries(hist);

      if ((method === 'Click' || method === 'Payme') && !confirmDigitalPayment) {
        pushToast({
          type: 'info',
          title: `${method} to‘lovi kutilmoqda`,
          message:
            'Click/Payme integratsiyasi ulanmaguncha avtomatik to‘landi deb belgilanmaydi. Tushum tushganda tasdiqlang.',
        });
      } else {
        pushToast({
          type: 'success',
          title: `To‘lov qabul qilindi (${method})`,
        });
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'To‘lovda xatolik',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setUpdatingOrder(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
          Buyurtmalar boshqaruvi
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Barcha ofitsiant buyurtmalari, to‘lovlar va o‘zgarishlar tarixi
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buyurtma raqami, taom, stol yoki ofitsiant..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <select
            value={waiterFilter}
            onChange={(e) => setWaiterFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
          >
            <option value="ALL">Barcha ofitsiantlar</option>
            {waiters.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
            className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
          >
            <option value="ALL">Barcha sanalar</option>
            <option value="TODAY">Bugun</option>
            <option value="YESTERDAY">Kecha</option>
            <option value="WEEK">Oxirgi 7 kun</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                : 'bg-[#FAF7F2] dark:bg-[#070F1D] text-slate-600 dark:text-slate-300'
            }`}
          >
            Barchasi ({orders.length})
          </button>
          {ORDER_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                  : 'bg-[#FAF7F2] dark:bg-[#070F1D] text-slate-600 dark:text-slate-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List Table */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Filtrga mos buyurtmalar topilmadi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Buyurtma</th>
                  <th className="py-3.5 px-4 font-medium">Ofitsiant · Stol</th>
                  <th className="py-3.5 px-4 font-medium">Taomlar</th>
                  <th className="py-3.5 px-4 font-medium">Vaqt</th>
                  <th className="py-3.5 px-4 font-medium">Holat</th>
                  <th className="py-3.5 px-4 font-medium">To‘lov</th>
                  <th className="py-3.5 px-5 font-medium text-right">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => openOrderModal(order)}
                    className="hover:bg-[#FAF7F2] dark:hover:bg-[#132645]/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5 font-mono-num font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                        {order.waiterName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {order.roomName ? `${order.roomName} · ` : ''}
                        {order.tableNumber}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {order.items.map((i) => `${i.dishName} ×${i.quantity}`).join(', ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          order.status === "To'landi"
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : order.status === 'Bekor qilindi'
                              ? 'text-rose-600 dark:text-rose-400'
                              : order.status === 'Yangi'
                                ? 'text-[#C99A3B]'
                                : 'text-sky-600 dark:text-sky-400'
                        }
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      {order.paymentMethod === 'None' ? (
                        <span className="text-slate-400">Kutilmoqda</span>
                      ) : (
                        <span
                          className={
                            order.paymentStatus === "To'landi"
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {order.paymentMethod} · {order.paymentStatus}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono-num font-bold text-[#0B172A] dark:text-[#F5EFE6] whitespace-nowrap">
                      {formatCurrency(order.totalAmount, cafeSettings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail & Payment Drawer Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-2xl w-full p-6 my-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6DFD3] dark:border-[#1E3252] pb-4">
              <div>
                <p className="text-xs font-medium text-[#C99A3B]">
                  {selectedOrder.waiterName} ·{' '}
                  {selectedOrder.roomName ? `${selectedOrder.roomName} · ` : ''}
                  {selectedOrder.tableNumber} · {formatDateTime(selectedOrder.createdAt)}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6] mt-0.5">
                  Buyurtma {selectedOrder.orderNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="p-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Items */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Buyurtma tarkibi (yaratilgan paytdagi narxlar)
              </p>
              <div className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl">
                {selectedOrder.items.map((item, idx) => (
                  <div key={`${item.dishId}_${idx}`} className="flex items-center justify-between px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                        {item.dishName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {formatCurrency(item.unitPrice, cafeSettings.currency)} × {item.quantity}
                      </p>
                    </div>
                    <p className="font-mono-num font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                      {formatCurrency(item.lineTotal, cafeSettings.currency)}
                    </p>
                  </div>
                ))}
                <div className="flex items-center justify-between px-4 py-3.5 bg-[#FAF7F2] dark:bg-[#070F1D] rounded-b-2xl">
                  <span className="text-sm font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                    Umumiy summa
                  </span>
                  <span className="text-lg font-bold font-mono-num text-[#C99A3B]">
                    {formatCurrency(selectedOrder.totalAmount, cafeSettings.currency)}
                  </span>
                </div>
              </div>
              {selectedOrder.note && (
                <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                  Izoh: {selectedOrder.note}
                </p>
              )}
            </div>

            {/* Status Management */}
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Buyurtma holatini o‘zgartirish
              </p>
              <div className="flex flex-wrap gap-2">
                {(['Yangi', 'Tayyorlanmoqda', 'Tayyor', 'Yetkazildi'] as OrderStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={updatingOrder || selectedOrder.status === 'Bekor qilindi'}
                      onClick={() => handleStatusChange(selectedOrder, st)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                        selectedOrder.status === st
                          ? 'bg-[#0B172A] text-white border-[#0B172A] dark:bg-[#C99A3B] dark:text-[#0B172A] dark:border-[#C99A3B]'
                          : 'bg-[#FAF7F2] dark:bg-[#070F1D] border-[#E6DFD3] dark:border-[#1E3252] text-slate-700 dark:text-slate-200 hover:border-[#C99A3B]'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
                {selectedOrder.status !== 'Bekor qilindi' && (
                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() => handleStatusChange(selectedOrder, 'Bekor qilindi')}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Bekor qilish</span>
                  </button>
                )}
              </div>
            </div>

            {/* Payment Section */}
            {selectedOrder.status !== 'Bekor qilindi' && (
              <div className="border-t border-[#E6DFD3] dark:border-[#1E3252] pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    To‘lov qabul qilish
                  </p>
                  <span className="text-xs font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                    Joriy: {selectedOrder.paymentMethod === 'None' ? 'Tanlanmagan' : `${selectedOrder.paymentMethod} (${selectedOrder.paymentStatus})`}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() => handlePayment(selectedOrder, 'Naqd pul')}
                    className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-emerald-500 bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Banknote className="w-4 h-4 text-emerald-600" />
                    <span>Naqd pul</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() => handlePayment(selectedOrder, 'Plastik karta')}
                    className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-sky-500 bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-sky-600" />
                    <span>Plastik karta</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() => handlePayment(selectedOrder, 'Click', false)}
                    className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 text-[#C99A3B]" />
                    <span>Click</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() => handlePayment(selectedOrder, 'Payme', false)}
                    className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 text-[#C99A3B]" />
                    <span>Payme</span>
                  </button>
                </div>

                {(selectedOrder.paymentMethod === 'Click' || selectedOrder.paymentMethod === 'Payme') &&
                  selectedOrder.paymentStatus === 'Kutilmoqda' && (
                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-amber-900 dark:text-amber-200">
                        {selectedOrder.paymentMethod} integratsiyasi avtomatik ulanmagan. Mijoz ilovadan
                        o‘tkazganini tekshirgach tasdiqlang.
                      </p>
                      <button
                        type="button"
                        disabled={updatingOrder}
                        onClick={() => handlePayment(selectedOrder, selectedOrder.paymentMethod, true)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tushganini tasdiqlash</span>
                      </button>
                    </div>
                  )}
              </div>
            )}

            {/* Order Audit History */}
            <div className="border-t border-[#E6DFD3] dark:border-[#1E3252] pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                <History className="w-3.5 h-3.5" />
                <span>O‘zgarishlar tarixi</span>
              </div>
              {loadingHistory ? (
                <p className="text-xs text-slate-400">Tarix yuklanmoqda...</p>
              ) : historyEntries.length === 0 ? (
                <p className="text-xs text-slate-400">Tarix yozuvlari topilmadi.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {historyEntries.map((h) => (
                    <div
                      key={h.id}
                      className="text-xs flex items-start justify-between gap-3 py-1.5 border-b border-[#E6DFD3]/50 dark:border-[#1E3252]/60 last:border-0"
                    >
                      <div>
                        <p className="font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                          {h.action}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {h.actorName} ({h.actorRole}){h.note ? ` · ${h.note}` : ''}
                        </p>
                      </div>
                      <span className="text-slate-400 whitespace-nowrap font-mono-num">
                        {formatDateTime(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
