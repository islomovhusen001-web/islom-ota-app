import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import {
  TrendingUp,
  ShoppingBag,
  Banknote,
  CreditCard,
  Receipt,
  Wallet,
  CalendarDays,
  Users,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatCurrency, formatTimeOnly, getTimestampMillis, toLocalDateKey } from '../../lib/format';

export function AdminDashboardView({ onOpenOrders }: { onOpenOrders: () => void }) {
  const { orders, expenses, waiters, cafeSettings } = usePos();

  const stats = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const validOrders = orders.filter((o) => o.status !== 'Bekor qilindi');
    const paidOrders = validOrders.filter((o) => o.paymentStatus === "To'landi");

    const todayOrders = validOrders.filter((o) => getTimestampMillis(o.createdAt) >= startOfToday);
    const todayPaid = paidOrders.filter(
      (o) => (o.paidAtMillis || getTimestampMillis(o.createdAt)) >= startOfToday
    );

    const todaySales = todayPaid.reduce((s, o) => s + o.totalAmount, 0);
    const cashToday = todayPaid
      .filter((o) => o.paymentMethod === 'Naqd pul')
      .reduce((s, o) => s + o.totalAmount, 0);
    const cardToday = todayPaid
      .filter((o) => o.paymentMethod === 'Plastik karta')
      .reduce((s, o) => s + o.totalAmount, 0);
    const digitalToday = todayPaid
      .filter((o) => o.paymentMethod === 'Click' || o.paymentMethod === 'Payme')
      .reduce((s, o) => s + o.totalAmount, 0);

    const todayExpenses = expenses
      .filter((e) => e.expenseDate === todayKey)
      .reduce((s, e) => s + e.amount, 0);

    const netProfitToday = todaySales - todayExpenses;

    const monthlySales = paidOrders
      .filter((o) => (o.paidAtMillis || getTimestampMillis(o.createdAt)) >= startOfMonth)
      .reduce((s, o) => s + o.totalAmount, 0);

    const activeWaitersCount = waiters.filter((w) => w.isActive && !w.isBlocked).length;

    // Top sold dishes (all non-cancelled orders for operational insight, prioritizing paid/active)
    const dishMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const o of validOrders) {
      for (const item of o.items) {
        const prev = dishMap.get(item.dishName) || {
          name: item.dishName,
          quantity: 0,
          revenue: 0,
        };
        prev.quantity += item.quantity;
        prev.revenue += item.lineTotal;
        dishMap.set(item.dishName, prev);
      }
    }
    const topDishes = Array.from(dishMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 6);

    // 7-day chart series
    const chartDays: { day: string; savdo: number; xarajat: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalDateKey(d);
      const dayStart = d.getTime();
      const dayEnd = dayStart + 86400000;

      const daySales = paidOrders
        .filter((o) => {
          const t = o.paidAtMillis || getTimestampMillis(o.createdAt);
          return t >= dayStart && t < dayEnd;
        })
        .reduce((s, o) => s + o.totalAmount, 0);

      const dayExp = expenses
        .filter((e) => e.expenseDate === key)
        .reduce((s, e) => s + e.amount, 0);

      chartDays.push({
        day: `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`,
        savdo: daySales,
        xarajat: dayExp,
      });
    }

    return {
      todaySales,
      todayOrderCount: todayOrders.length,
      cashToday,
      cardToday,
      digitalToday,
      todayExpenses,
      netProfitToday,
      monthlySales,
      activeWaitersCount,
      topDishes,
      chartDays,
      recentOrders: orders.slice(0, 8),
    };
  }, [orders, expenses, waiters]);

  const kpiCards = [
    {
      label: 'Bugungi jami savdo',
      value: formatCurrency(stats.todaySales, cafeSettings.currency),
      sub: stats.digitalToday > 0 ? `Click/Payme: ${formatCurrency(stats.digitalToday)}` : 'To‘langan buyurtmalar',
      icon: TrendingUp,
      accent: 'text-[#C99A3B]',
    },
    {
      label: 'Bugungi buyurtmalar soni',
      value: `${stats.todayOrderCount} ta`,
      sub: 'Bekor qilinganlardan tashqari',
      icon: ShoppingBag,
      accent: 'text-[#0B172A] dark:text-[#D4AF37]',
    },
    {
      label: 'Naqd pul tushumi',
      value: formatCurrency(stats.cashToday, cafeSettings.currency),
      sub: 'Bugungi naqd kassa',
      icon: Banknote,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Plastik karta tushumi',
      value: formatCurrency(stats.cardToday, cafeSettings.currency),
      sub: 'Terminal orqali',
      icon: CreditCard,
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'Bugungi xarajatlar',
      value: formatCurrency(stats.todayExpenses, cafeSettings.currency),
      sub: 'Bugungi chiqimlar',
      icon: Receipt,
      accent: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'Sof daromad (Bugun)',
      value: formatCurrency(stats.netProfitToday, cafeSettings.currency),
      sub: 'Savdo − Xarajatlar',
      icon: Wallet,
      accent: stats.netProfitToday >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600',
    },
    {
      label: 'Oylik savdo',
      value: formatCurrency(stats.monthlySales, cafeSettings.currency),
      sub: 'Joriy oy jami tushumi',
      icon: CalendarDays,
      accent: 'text-[#C99A3B]',
    },
    {
      label: 'Faol ofitsiantlar soni',
      value: `${stats.activeWaitersCount} nafar`,
      sub: `Jami ro‘yxatda: ${waiters.length} nafar`,
      icon: Users,
      accent: 'text-[#0B172A] dark:text-[#D4AF37]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            Boshqaruv paneli
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real vaqt rejimida kafe ko‘rsatkichlari va tushum tahlili
          </p>
        </div>
      </div>

      {/* 8 KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.accent} shrink-0`} />
              </div>
              <p className="text-xl sm:text-2xl font-bold font-mono-num text-[#0B172A] dark:text-[#F5EFE6] tracking-tight">
                {card.value}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Oxirgi 7 kunlik savdo va xarajatlar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kunlik tushum va chiqimlar dinamikasi
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.chartDays} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="goldSavdo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C99A3B" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#C99A3B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={70} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), cafeSettings.currency)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E6DFD3',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="savdo"
                  name="Savdo"
                  stroke="#C99A3B"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#goldSavdo)"
                />
                <Area
                  type="monotone"
                  dataKey="xarajat"
                  name="Xarajat"
                  stroke="#E11D48"
                  strokeWidth={2}
                  fillOpacity={0.1}
                  fill="#E11D48"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Eng ko‘p sotilgan taomlar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Buyurtma porsiyalari bo‘yicha yetakchilar
            </p>
          </div>
          {stats.topDishes.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Hozircha sotuv ma’lumotlari yo‘q
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.topDishes}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(value) => `${Number(value ?? 0)} porsiya`}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E6DFD3',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="quantity" name="Soni" fill="#0B172A" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Oxirgi buyurtmalar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ofitsiantlardan tushgan so‘nggi buyurtmalar oqimi
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOrders}
            className="text-xs font-semibold text-[#C99A3B] hover:underline whitespace-nowrap cursor-pointer"
          >
            Barchasini ko‘rish
          </button>
        </div>

        {stats.recentOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Hali buyurtmalar kelib tushmagan. Ofitsiant buyurtma yuborgan zahoti bu yerda paydo bo‘ladi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Raqam</th>
                  <th className="py-3 px-4 font-medium">Ofitsiant</th>
                  <th className="py-3 px-4 font-medium">Stol / Vaqt</th>
                  <th className="py-3 px-4 font-medium">Holat</th>
                  <th className="py-3 px-4 font-medium">To‘lov</th>
                  <th className="py-3 px-5 font-medium text-right">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {stats.recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={onOpenOrders}
                    className="hover:bg-[#FAF7F2] dark:hover:bg-[#132645]/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 font-mono-num font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-200">
                      {order.waiterName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      Stol {order.tableNumber} · {formatTimeOnly(order.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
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
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {order.paymentMethod === 'None' ? 'To‘lanmagan' : `${order.paymentMethod} · ${order.paymentStatus}`}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                      {formatCurrency(order.totalAmount, cafeSettings.currency)}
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
