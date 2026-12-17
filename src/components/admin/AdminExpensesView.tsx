import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Wallet, Receipt, TrendingUp } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatCurrency, toLocalDateKey } from '../../lib/format';
import { createExpense, deleteExpense } from '../../lib/posActions';
import { Expense, ExpenseCategory } from '../../types/pos';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Mahsulot xaridi',
  'Ishchilar maoshi',
  'Ijara',
  'Elektr energiyasi',
  'Gaz',
  'Suv',
  'Boshqa xarajatlar',
];

export function AdminExpensesView() {
  const { expenses, orders, cafeSettings, posSession, pushToast } = usePos();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Mahsulot xaridi');
  const [expenseDate, setExpenseDate] = useState(toLocalDateKey());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  const actorName = posSession?.displayName || 'Admin';

  const summary = useMemo(() => {
    const totalRevenue = orders
      .filter((o) => o.status !== 'Bekor qilindi' && o.paymentStatus === "To'landi")
      .reduce((s, o) => s + o.totalAmount, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = totalRevenue - totalExpenses;
    return { totalRevenue, totalExpenses, netProfit };
  }, [orders, expenses]);

  const filteredExpenses = useMemo(() => {
    if (filterCategory === 'ALL') return expenses;
    return expenses.filter((e) => e.category === filterCategory);
  }, [expenses, filterCategory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createExpense(
        {
          title,
          amount: Number(amount),
          category,
          expenseDate,
          note,
        },
        actorName
      );
      setTitle('');
      setAmount('');
      setNote('');
      pushToast({
        type: 'success',
        title: 'Xarajat saqlandi',
        message: 'Sof daromad avtomatik qayta hisoblandi.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Saqlashda xatolik',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp: Expense) => {
    try {
      await deleteExpense(exp, actorName);
      pushToast({ type: 'success', title: 'Xarajat o‘chirildi' });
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
          Xarajatlar bo‘limi
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Kafe chiqimlarini kiriting — Sof daromad = Jami tushum − Jami xarajatlar
        </p>
      </div>

      {/* Profit Formula Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Jami tushum (To‘langan)
            </span>
            <TrendingUp className="w-4 h-4 text-[#C99A3B]" />
          </div>
          <p className="text-2xl font-bold font-mono-num text-[#0B172A] dark:text-[#F5EFE6]">
            {formatCurrency(summary.totalRevenue, cafeSettings.currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Jami xarajatlar
            </span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-mono-num text-rose-600 dark:text-rose-400">
            {formatCurrency(summary.totalExpenses, cafeSettings.currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sof daromad
            </span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            className={`text-2xl font-bold font-mono-num ${
              summary.netProfit >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.netProfit, cafeSettings.currency)}
          </p>
        </div>
      </div>

      {/* Add Expense Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-5 space-y-4"
      >
        <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
          Yangi xarajat kiritish
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Xarajat nomi
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Masalan: Mol go‘shti 25 kg"
              required
              maxLength={120}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Summasi ({cafeSettings.currency})
            </label>
            <input
              type="number"
              min={1}
              step={500}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="2500000"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Kategoriya
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Sana
            </label>
            <input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num focus:outline-none focus:border-[#C99A3B]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Izoh (ixtiyoriy)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Qo‘shimcha tafsilotlar..."
              maxLength={300}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saqlanmoqda...' : 'Xarajat qo‘shish'}</span>
          </button>
        </div>
      </form>

      {/* Expenses List */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DFD3] dark:border-[#1E3252] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
            Xarajatlar ro‘yxati ({filteredExpenses.length})
          </h3>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-medium focus:outline-none"
          >
            <option value="ALL">Barcha kategoriyalar</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Hali xarajatlar kiritilmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DFD3] dark:border-[#1E3252] text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Nomi</th>
                  <th className="py-3 px-4 font-medium">Kategoriya</th>
                  <th className="py-3 px-4 font-medium">Sana</th>
                  <th className="py-3 px-4 font-medium">Izoh</th>
                  <th className="py-3 px-4 font-medium text-right">Summa</th>
                  <th className="py-3 px-5 font-medium text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#132645]/40">
                    <td className="py-3 px-5 font-medium text-[#0B172A] dark:text-[#F5EFE6]">
                      {exp.title}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {exp.category}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      {exp.expenseDate}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {exp.note || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      {formatCurrency(exp.amount, cafeSettings.currency)}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(exp)}
                        aria-label="O‘chirish"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
