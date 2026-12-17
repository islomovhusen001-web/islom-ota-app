import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  UserPlus,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Trash2,
  Power,
  Smartphone,
  Copy,
  Plus,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatCurrency } from '../../lib/format';
import {
  createTerminalInvite,
  createWaiterAccount,
  deleteWaiterAccount,
  toggleTerminalInvite,
  updateWaiterStatus,
} from '../../lib/posActions';
import { Waiter } from '../../types/pos';

export function AdminWaitersView() {
  const { waiters, orders, terminalInvites, cafeSettings, posSession, pushToast } = usePos();

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Waiter | null>(null);

  const [inviteLabel, setInviteLabel] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);

  const actorName = posSession?.displayName || 'Admin';

  const waiterMetrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Bekor qilindi');
    return waiters.map((w) => {
      const wOrders = validOrders.filter((o) => o.waiterId === w.id);
      const paidOrders = wOrders.filter((o) => o.paymentStatus === "To'landi");
      const totalRevenue = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
      const allRevenue = wOrders.reduce((s, o) => s + o.totalAmount, 0);
      return {
        waiter: w,
        orderCount: wOrders.length,
        paidRevenue: totalRevenue,
        allRevenue,
      };
    });
  }, [waiters, orders]);

  const chartData = useMemo(() => {
    return waiterMetrics.map((m) => ({
      name: m.waiter.name,
      savdo: m.allRevenue,
      buyurtma: m.orderCount,
    }));
  }, [waiterMetrics]);

  const handleAddWaiter = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await createWaiterAccount(newName, actorName);
      setNewName('');
      pushToast({
        type: 'success',
        title: 'Ofitsiant hisobi yaratildi',
        message: 'Endi ofitsiant o‘z telefonidan birinchi kirishda parol o‘rnatishi mumkin.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Qo‘shib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingInvite(true);
    try {
      const code = await createTerminalInvite(inviteLabel || 'Ofitsiant telefoni', actorName);
      setInviteLabel('');
      pushToast({
        type: 'success',
        title: `Terminal kodi: ${code}`,
        message: 'Boshqa telefondan kirishda ushbu kodni kiriting.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Kod yaratilmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleDeleteWaiter = async () => {
    if (!confirmDelete) return;
    try {
      await deleteWaiterAccount(confirmDelete, actorName);
      setConfirmDelete(null);
      pushToast({ type: 'success', title: 'Ofitsiant hisobi o‘chirildi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'O‘chirib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
          Ofitsiantlarni boshqarish
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Yangi ofitsiant qo‘shish, faollikni nazorat qilish va savdo samaradorligini taqqoslash
        </p>
      </div>

      {/* Add Waiter & Terminal Link */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6] mb-1">
            Yangi ofitsiant qo‘shish
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Ofitsiant ismini kiriting. Birinchi kirishda o‘zi shaxsiy parol yaratadi.
          </p>
          <form onSubmit={handleAddWaiter} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ofitsiant ismi (masalan: Sardorbek)"
              required
              minLength={2}
              maxLength={80}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>{creating ? 'Qo‘shilmoqda...' : 'Hisob yaratish'}</span>
            </button>
          </form>
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <Smartphone className="w-4 h-4 text-[#C99A3B]" />
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Boshqa telefonlarni ulash kodi
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Ofitsiant o‘zining Google hisobi bilan kirsa, kafega ulanish uchun quyidagi koddan foydalanadi.
          </p>
          <form onSubmit={handleCreateInvite} className="flex flex-col sm:flex-row gap-2.5 mb-3">
            <input
              type="text"
              value={inviteLabel}
              onChange={(e) => setInviteLabel(e.target.value)}
              placeholder="Qurilma nomi (masalan: Zal telefoni 2)"
              maxLength={80}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
            <button
              type="submit"
              disabled={creatingInvite}
              className="px-4 py-2.5 rounded-xl border border-[#C99A3B] text-[#0B172A] dark:text-[#D4AF37] text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Kod yaratish</span>
            </button>
          </form>

          {terminalInvites.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {terminalInvites.slice(0, 6).map((inv) => (
                <div
                  key={inv.code}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs"
                >
                  <span className="font-mono-num font-bold text-[#0B172A] dark:text-[#D4AF37]">
                    {inv.code}
                  </span>
                  <span className="text-slate-500">{inv.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(inv.code);
                      pushToast({ type: 'info', title: `${inv.code} nusxalandi` });
                    }}
                    title="Nusxa olish"
                    className="text-slate-400 hover:text-[#C99A3B] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTerminalInvite(inv.code, !inv.isActive)}
                    className={`font-medium cursor-pointer ${
                      inv.isActive ? 'text-emerald-600' : 'text-rose-500'
                    }`}
                  >
                    {inv.isActive ? 'Faol' : 'O‘chiq'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Performance Comparison Chart */}
      {chartData.length > 0 && (
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6] mb-1">
            Ofitsiantlar samaradorligini taqqoslash
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Har bir ofitsiantning umumiy buyurtma savdosi hajmi
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} width={75} />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0), cafeSettings.currency)}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                <Bar dataKey="savdo" name="Savdo" fill="#C99A3B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Waiters Table */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DFD3] dark:border-[#1E3252]">
          <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
            Ofitsiantlar ro‘yxati ({waiters.length})
          </h3>
        </div>

        {waiterMetrics.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Hali ofitsiantlar qo‘shilmagan. Yuqoridagi forma orqali birinchi ofitsiantni yarating.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Ofitsiant</th>
                  <th className="py-3 px-4 font-medium">Holati</th>
                  <th className="py-3 px-4 font-medium">Parol holati</th>
                  <th className="py-3 px-4 font-medium text-right">Buyurtmalar</th>
                  <th className="py-3 px-4 font-medium text-right">Jami savdo</th>
                  <th className="py-3 px-5 font-medium text-right">Boshqaruv</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {waiterMetrics.map(({ waiter, orderCount, allRevenue }) => (
                  <tr key={waiter.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#132645]/40">
                    <td className="py-3.5 px-5 font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                      {waiter.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      {waiter.isBlocked ? (
                        <span className="text-rose-600 dark:text-rose-400">Bloklangan</span>
                      ) : waiter.isActive ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Faol</span>
                      ) : (
                        <span className="text-slate-500">Nofaol</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {waiter.passwordSet ? 'O‘rnatilgan' : 'Birinchi kirishda yaratadi'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {orderCount} ta
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#C99A3B]">
                      {formatCurrency(allRevenue, cafeSettings.currency)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateWaiterStatus(waiter, { isActive: !waiter.isActive }, actorName)
                          }
                          title={waiter.isActive ? 'Nofaol qilish' : 'Faollashtirish'}
                          className="p-2 rounded-lg border border-[#E6DFD3] dark:border-[#1E3252] text-slate-600 dark:text-slate-300 hover:border-[#C99A3B] cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateWaiterStatus(waiter, { isBlocked: !waiter.isBlocked }, actorName)
                          }
                          title={waiter.isBlocked ? 'Blokdan chiqarish' : 'Vaqtincha bloklash'}
                          className={`p-2 rounded-lg border border-[#E6DFD3] dark:border-[#1E3252] cursor-pointer ${
                            waiter.isBlocked
                              ? 'text-emerald-600 hover:border-emerald-500'
                              : 'text-amber-600 hover:border-amber-500'
                          }`}
                        >
                          {waiter.isBlocked ? (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateWaiterStatus(waiter, { resetPassword: true }, actorName)
                          }
                          title="Parolni tiklash"
                          className="p-2 rounded-lg border border-[#E6DFD3] dark:border-[#1E3252] text-slate-600 dark:text-slate-300 hover:border-[#C99A3B] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(waiter)}
                          title="O‘chirish"
                          className="p-2 rounded-lg border border-[#E6DFD3] dark:border-[#1E3252] text-rose-600 hover:border-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Delete Waiter */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-[#0B172A] dark:text-[#F5EFE6] mb-2">
              Ofitsiantni o‘chirish
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
              «{confirmDelete.name}» hisobi o‘chirilsinmi? Avvalgi buyurtmalar hisobotlarda saqlanib
              qoladi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleDeleteWaiter}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                O‘chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
