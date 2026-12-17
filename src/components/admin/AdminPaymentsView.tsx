import React, { useMemo, useState } from 'react';
import { Banknote, CreditCard, Smartphone, CheckCircle2, Clock } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatCurrency, formatDateTime } from '../../lib/format';
import { updateOrderByAdmin } from '../../lib/posActions';
import { Order, PaymentMethod } from '../../types/pos';

export function AdminPaymentsView() {
  const { orders, cafeSettings, posSession, pushToast } = usePos();
  const actorName = posSession?.displayName || 'Admin';

  const [statusFilter, setStatusFilter] = useState<'ALL' | "To'lanmagan" | 'Kutilmoqda' | "To'landi">('ALL');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const nonCancelledOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Bekor qilindi'),
    [orders]
  );

  const totals = useMemo(() => {
    let cash = 0;
    let card = 0;
    let digital = 0;
    let unpaid = 0;

    for (const o of nonCancelledOrders) {
      if (o.paymentStatus === "To'landi") {
        if (o.paymentMethod === 'Naqd pul') cash += o.totalAmount;
        else if (o.paymentMethod === 'Plastik karta') card += o.totalAmount;
        else digital += o.totalAmount;
      } else {
        unpaid += o.totalAmount;
      }
    }

    return { cash, card, digital, unpaid };
  }, [nonCancelledOrders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ALL') return nonCancelledOrders;
    return nonCancelledOrders.filter((o) => o.paymentStatus === statusFilter);
  }, [nonCancelledOrders, statusFilter]);

  const handleQuickPay = async (
    order: Order,
    method: PaymentMethod,
    confirmDigital = false
  ) => {
    setProcessingId(order.id);
    try {
      await updateOrderByAdmin({
        order,
        paymentMethod: method,
        confirmDigitalPayment: confirmDigital,
        actorName,
      });
      if ((method === 'Click' || method === 'Payme') && !confirmDigital) {
        pushToast({
          type: 'info',
          title: `${method} to‘lovi kutilmoqda`,
          message: 'Pul tushganini tekshirgach tasdiqlang.',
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
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
          To‘lovlar nazorati
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Naqd, plastik karta, Click va Payme tushumlari hamda qarzdor stollar hisobi
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Naqd pul tushumi</span>
            <Banknote className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono-num text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            {formatCurrency(totals.cash, cafeSettings.currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Plastik karta tushumi</span>
            <CreditCard className="w-4 h-4 text-sky-600" />
          </div>
          <p className="font-mono-num text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            {formatCurrency(totals.card, cafeSettings.currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Click / Payme (Tasdiqlangan)</span>
            <Smartphone className="w-4 h-4 text-[#C99A3B]" />
          </div>
          <p className="font-mono-num text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            {formatCurrency(totals.digital, cafeSettings.currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>To‘lanishi kutilayotgan</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-mono-num text-xl font-bold text-amber-600 dark:text-amber-400">
            {formatCurrency(totals.unpaid, cafeSettings.currency)}
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'ALL', label: 'Barchasi' },
            { id: "To'lanmagan", label: 'To‘lanmagan' },
            { id: 'Kutilmoqda', label: 'Click / Payme kutilmoqda' },
            { id: "To'landi", label: 'To‘langan' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              statusFilter === tab.id
                ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                : 'bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Payments Table */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tanlangan filtr bo‘yicha to‘lovlar topilmadi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Buyurtma</th>
                  <th className="py-3.5 px-4 font-medium">Xona · Stol · Ofitsiant</th>
                  <th className="py-3.5 px-4 font-medium">Vaqt</th>
                  <th className="py-3.5 px-4 font-medium">Holat</th>
                  <th className="py-3.5 px-4 font-medium text-right">Summa</th>
                  <th className="py-3.5 px-5 font-medium text-right">Tezkor qabul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#FAF7F2]/60 dark:hover:bg-[#132645]/30">
                    <td className="py-3.5 px-5 font-mono-num font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                        {order.roomName ? `${order.roomName} · ` : ''}
                        {order.tableNumber}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {order.waiterName}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          order.paymentStatus === "To'landi"
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : order.paymentStatus === 'Kutilmoqda'
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : 'text-rose-600 dark:text-rose-400 font-semibold'
                        }
                      >
                        {order.paymentMethod === 'None'
                          ? "To'lanmagan"
                          : `${order.paymentMethod} · ${order.paymentStatus}`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#0B172A] dark:text-[#F5EFE6] whitespace-nowrap">
                      {formatCurrency(order.totalAmount, cafeSettings.currency)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {order.paymentStatus === "To'landi" ? (
                        <span className="text-xs text-emerald-600 font-semibold">Yopilgan</span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={processingId === order.id}
                            onClick={() => handleQuickPay(order, 'Naqd pul', true)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-emerald-500 text-xs font-semibold cursor-pointer"
                          >
                            Naqd
                          </button>
                          <button
                            type="button"
                            disabled={processingId === order.id}
                            onClick={() => handleQuickPay(order, 'Plastik karta', true)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-sky-500 text-xs font-semibold cursor-pointer"
                          >
                            Karta
                          </button>
                          {order.paymentStatus === 'Kutilmoqda' ? (
                            <button
                              type="button"
                              disabled={processingId === order.id}
                              onClick={() =>
                                handleQuickPay(order, order.paymentMethod, true)
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Tasdiqlash</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={processingId === order.id}
                              onClick={() => handleQuickPay(order, 'Click', false)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] text-xs font-semibold cursor-pointer"
                            >
                              Click
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
