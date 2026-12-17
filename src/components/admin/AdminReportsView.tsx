import React, { useMemo, useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Calendar,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatCurrency, getTimestampMillis, toLocalDateKey } from '../../lib/format';
import { exportReportToExcel, exportReportToPdf, ReportSummary } from '../../lib/exportReports';

type PeriodKey = 'TODAY' | 'YESTERDAY' | 'LAST_7' | 'LAST_30' | 'THIS_MONTH' | 'CUSTOM';

export function AdminReportsView() {
  const { orders, expenses, cafeSettings, pushToast } = usePos();

  const [period, setPeriod] = useState<PeriodKey>('TODAY');
  const [customStart, setCustomStart] = useState(toLocalDateKey());
  const [customEnd, setCustomEnd] = useState(toLocalDateKey());

  const { startMs, endMs, startKey, endKey, periodLabel } = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 86400000 - 1;

    if (period === 'TODAY') {
      const k = toLocalDateKey(now);
      return { startMs: todayStart, endMs: todayEnd, startKey: k, endKey: k, periodLabel: 'Bugun' };
    }
    if (period === 'YESTERDAY') {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const k = toLocalDateKey(d);
      return {
        startMs: d.getTime(),
        endMs: d.getTime() + 86400000 - 1,
        startKey: k,
        endKey: k,
        periodLabel: 'Kecha',
      };
    }
    if (period === 'LAST_7') {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      return {
        startMs: d.getTime(),
        endMs: todayEnd,
        startKey: toLocalDateKey(d),
        endKey: toLocalDateKey(now),
        periodLabel: 'Oxirgi 7 kun',
      };
    }
    if (period === 'LAST_30') {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
      return {
        startMs: d.getTime(),
        endMs: todayEnd,
        startKey: toLocalDateKey(d),
        endKey: toLocalDateKey(now),
        periodLabel: 'Oxirgi 30 kun',
      };
    }
    if (period === 'THIS_MONTH') {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      return {
        startMs: d.getTime(),
        endMs: todayEnd,
        startKey: toLocalDateKey(d),
        endKey: toLocalDateKey(now),
        periodLabel: 'Shu oy',
      };
    }

    const sParts = customStart.split('-').map(Number);
    const eParts = customEnd.split('-').map(Number);
    const sDate = new Date(sParts[0] || now.getFullYear(), (sParts[1] || 1) - 1, sParts[2] || 1);
    const eDate = new Date(eParts[0] || now.getFullYear(), (eParts[1] || 1) - 1, eParts[2] || 1);
    return {
      startMs: sDate.getTime(),
      endMs: eDate.getTime() + 86400000 - 1,
      startKey: customStart,
      endKey: customEnd,
      periodLabel: `${customStart} — ${customEnd}`,
    };
  }, [period, customStart, customEnd]);

  const summary: ReportSummary = useMemo(() => {
    const periodOrders = orders.filter((o) => {
      if (o.status === 'Bekor qilindi') return false;
      const ms = getTimestampMillis(o.createdAt);
      return ms >= startMs && ms <= endMs;
    });

    const paidOrders = periodOrders.filter((o) => o.paymentStatus === "To'landi");
    const periodExpenses = expenses.filter(
      (e) => e.expenseDate >= startKey && e.expenseDate <= endKey
    );

    const totalSales = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalExpenses = periodExpenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = totalSales - totalExpenses;

    const cashTotal = paidOrders
      .filter((o) => o.paymentMethod === 'Naqd pul')
      .reduce((s, o) => s + o.totalAmount, 0);
    const cardTotal = paidOrders
      .filter((o) => o.paymentMethod === 'Plastik karta')
      .reduce((s, o) => s + o.totalAmount, 0);
    const digitalTotal = paidOrders
      .filter((o) => o.paymentMethod === 'Click' || o.paymentMethod === 'Payme')
      .reduce((s, o) => s + o.totalAmount, 0);

    const orderCount = periodOrders.length;
    const averageOrder = paidOrders.length > 0 ? totalSales / paidOrders.length : 0;

    const dishMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const o of periodOrders) {
      for (const item of o.items) {
        const cur = dishMap.get(item.dishName) || {
          name: item.dishName,
          quantity: 0,
          revenue: 0,
        };
        cur.quantity += item.quantity;
        cur.revenue += item.lineTotal;
        dishMap.set(item.dishName, cur);
      }
    }
    const topDishes = Array.from(dishMap.values()).sort((a, b) => b.quantity - a.quantity);

    const waiterMap = new Map<string, { name: string; orderCount: number; revenue: number }>();
    for (const o of periodOrders) {
      const cur = waiterMap.get(o.waiterName) || {
        name: o.waiterName,
        orderCount: 0,
        revenue: 0,
      };
      cur.orderCount += 1;
      if (o.paymentStatus === "To'landi") {
        cur.revenue += o.totalAmount;
      }
      waiterMap.set(o.waiterName, cur);
    }
    const waiterStats = Array.from(waiterMap.values()).sort((a, b) => b.revenue - a.revenue);

    return {
      periodLabel,
      cafeName: cafeSettings.cafeName,
      totalSales,
      totalExpenses,
      netProfit,
      cashTotal,
      cardTotal,
      digitalTotal,
      orderCount,
      averageOrder,
      topDishes,
      waiterStats,
      orders: periodOrders,
      expenses: periodExpenses,
    };
  }, [orders, expenses, startMs, endMs, startKey, endKey, periodLabel, cafeSettings.cafeName]);

  const handleExportPdf = () => {
    exportReportToPdf(summary);
    pushToast({ type: 'success', title: 'PDF hisobot yuklab olindi' });
  };

  const handleExportExcel = () => {
    exportReportToExcel(summary);
    pushToast({ type: 'success', title: 'Excel hisobot yuklab olindi' });
  };

  const periodButtons: { key: PeriodKey; label: string }[] = [
    { key: 'TODAY', label: 'Bugun' },
    { key: 'YESTERDAY', label: 'Kecha' },
    { key: 'LAST_7', label: 'Oxirgi 7 kun' },
    { key: 'LAST_30', label: 'Oxirgi 30 kun' },
    { key: 'THIS_MONTH', label: 'Shu oy' },
    { key: 'CUSTOM', label: 'Sana oralig‘i' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            Moliyaviy hisobotlar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tanlangan muddat bo‘yicha to‘liq tushum, xarajat, sof foyda va eksport
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-4 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#132645] text-white text-sm font-semibold flex items-center gap-2 hover:opacity-95 whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#D4AF37]" />
            <span>PDF yuklab olish</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-xl bg-[#C99A3B] text-[#0B172A] text-sm font-semibold flex items-center gap-2 hover:opacity-95 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel yuklab olish</span>
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {periodButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setPeriod(btn.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                period === btn.key
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                  : 'bg-[#FAF7F2] dark:bg-[#070F1D] text-slate-600 dark:text-slate-300'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {period === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E6DFD3] dark:border-[#1E3252]">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#C99A3B]" />
              <span className="text-xs text-slate-500">Dan:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-mono-num"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Gacha:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-mono-num"
              />
            </div>
          </div>
        )}
      </div>

      {/* Key Financial Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jami savdo</p>
          <p className="text-2xl font-bold font-mono-num text-[#0B172A] dark:text-[#F5EFE6] mt-1">
            {formatCurrency(summary.totalSales, cafeSettings.currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jami xarajatlar</p>
          <p className="text-2xl font-bold font-mono-num text-rose-600 dark:text-rose-400 mt-1">
            {formatCurrency(summary.totalExpenses, cafeSettings.currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Sof daromad</p>
          <p
            className={`text-2xl font-bold font-mono-num mt-1 ${
              summary.netProfit >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.netProfit, cafeSettings.currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Buyurtmalar · O‘rtacha chek
          </p>
          <p className="text-lg font-bold font-mono-num text-[#0B172A] dark:text-[#F5EFE6] mt-1">
            {summary.orderCount} ta · {formatCurrency(summary.averageOrder, cafeSettings.currency)}
          </p>
        </div>
      </div>

      {/* Payment Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Naqd pul tushumi</p>
          <p className="text-xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-1">
            {formatCurrency(summary.cashTotal, cafeSettings.currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Plastik karta tushumi</p>
          <p className="text-xl font-bold font-mono-num text-sky-600 dark:text-sky-400 mt-1">
            {formatCurrency(summary.cardTotal, cafeSettings.currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Click / Payme tushumi</p>
          <p className="text-xl font-bold font-mono-num text-[#C99A3B] mt-1">
            {formatCurrency(summary.digitalTotal, cafeSettings.currency)}
          </p>
        </div>
      </div>

      {/* Top Dishes & Waiter Sales Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E6DFD3] dark:border-[#1E3252]">
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Eng ko‘p sotilgan taomlar
            </h3>
          </div>
          {summary.topDishes.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">Ma’lumot yo‘q</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500">
                  <th className="py-2.5 px-5">Taom</th>
                  <th className="py-2.5 px-4 text-right">Soni</th>
                  <th className="py-2.5 px-5 text-right">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {summary.topDishes.slice(0, 10).map((d) => (
                  <tr key={d.name}>
                    <td className="py-2.5 px-5 font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                      {d.name}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">{d.quantity} ta</td>
                    <td className="py-2.5 px-5 text-right font-mono-num font-semibold text-[#C99A3B]">
                      {formatCurrency(d.revenue, cafeSettings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E6DFD3] dark:border-[#1E3252]">
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Ofitsiantlar savdosi
            </h3>
          </div>
          {summary.waiterStats.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">Ma’lumot yo‘q</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500">
                  <th className="py-2.5 px-5">Ofitsiant</th>
                  <th className="py-2.5 px-4 text-right">Buyurtmalar</th>
                  <th className="py-2.5 px-5 text-right">To‘langan savdo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {summary.waiterStats.map((w) => (
                  <tr key={w.name}>
                    <td className="py-2.5 px-5 font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                      {w.name}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">{w.orderCount} ta</td>
                    <td className="py-2.5 px-5 text-right font-mono-num font-semibold text-[#C99A3B]">
                      {formatCurrency(w.revenue, cafeSettings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
