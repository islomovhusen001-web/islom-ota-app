import React, { useMemo, useState } from 'react';
import { FolderPlus, Pencil, Trash2, Check, X, Power, Layers } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { createCategory, removeCategory, updateCategory } from '../../lib/posActions';
import { Category } from '../../types/pos';

export function AdminCategoriesView() {
  const { categories, dishes, posSession, pushToast } = usePos();
  const actorName = posSession?.displayName || 'Admin';

  const [newName, setNewName] = useState('');
  const [newOrder, setNewOrder] = useState('9');
  const [savingNew, setSavingNew] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editOrder, setEditOrder] = useState('1');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const dishCountByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of dishes) {
      map[d.categoryId] = (map[d.categoryId] || 0) + 1;
    }
    return map;
  }, [dishes]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSavingNew(true);
    try {
      await createCategory(newName, Number(newOrder) || categories.length + 1, actorName);
      setNewName('');
      setNewOrder(String(categories.length + 2));
      pushToast({ type: 'success', title: 'Kategoriya qo‘shildi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Xatolik',
        message: err instanceof Error ? err.message : 'Saqlab bo‘lmadi.',
      });
    } finally {
      setSavingNew(false);
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditOrder(String(cat.sortOrder));
  };

  const handleSaveEdit = async (cat: Category) => {
    if (!editName.trim()) return;
    setSavingEdit(true);
    try {
      await updateCategory(
        cat,
        {
          name: editName,
          sortOrder: Number(editOrder) || cat.sortOrder,
        },
        actorName
      );
      setEditingId(null);
      pushToast({ type: 'success', title: 'Kategoriya yangilandi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Yangilab bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    try {
      await updateCategory(cat, { isActive: !cat.isActive }, actorName);
      pushToast({
        type: 'info',
        title: cat.isActive ? 'Kategoriya yashirildi' : 'Kategoriya faollashtirildi',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Xatolik',
        message: err instanceof Error ? err.message : 'Holat o‘zgarmadi.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeCategory(deleteTarget, actorName);
      pushToast({ type: 'success', title: 'Kategoriya o‘chirildi' });
      setDeleteTarget(null);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'O‘chirib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
          Kategoriyalar boshqaruvi
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Menyu bo‘limlarini yaratish, tartiblash, faollashtirish va o‘zgartirish
        </p>
      </div>

      {/* Create New Category */}
      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
      >
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Yangi kategoriya nomi
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={60}
            required
            placeholder="Masalan: Gazaklar, Desertlar, Nonlar..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
          />
        </div>
        <div className="sm:w-32">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Tartib raqami
          </label>
          <input
            type="number"
            min={1}
            max={999}
            value={newOrder}
            onChange={(e) => setNewOrder(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num focus:outline-none focus:border-[#C99A3B]"
          />
        </div>
        <button
          type="submit"
          disabled={savingNew}
          className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <FolderPlus className="w-4 h-4" />
          <span>{savingNew ? 'Saqlanmoqda...' : 'Qo‘shish'}</span>
        </button>
      </form>

      {/* Category List */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        {categories.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Hali kategoriyalar yaratilmagan.
          </div>
        ) : (
          <div className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252]">
            {categories.map((cat) => {
              const dishCount = dishCountByCategory[cat.id] || 0;
              const isEditing = editingId === cat.id;

              return (
                <div
                  key={cat.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={60}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#C99A3B] text-sm"
                      />
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={editOrder}
                        onChange={(e) => setEditOrder(e.target.value)}
                        className="w-24 px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(cat)}
                          className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Saqlash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#070F1D] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Bekor</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-center font-mono-num text-xs font-bold text-[#C99A3B] shrink-0">
                          #{cat.sortOrder}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-base font-bold text-[#0B172A] dark:text-[#F5EFE6] truncate">
                              {cat.name}
                            </p>
                            {!cat.isActive && (
                              <span className="text-xs font-semibold text-slate-400">
                                · Yashirilgan
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-[#C99A3B]" />
                            <span>{dishCount} ta taom biriktirilgan</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(cat)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                            cat.isActive
                              ? 'bg-[#FAF7F2] dark:bg-[#070F1D] border-[#E6DFD3] dark:border-[#1E3252] text-emerald-700 dark:text-emerald-400'
                              : 'bg-slate-100 dark:bg-[#070F1D] border-slate-300 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{cat.isActive ? 'Faol' : 'Nofaol'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] cursor-pointer"
                          aria-label="Tahrirlash"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-rose-400 text-rose-600 cursor-pointer"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              Kategoriyani o‘chirish
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>«{deleteTarget.name}»</strong> kategoriyasini o‘chirmoqchimisiz?
              {(dishCountByCategory[deleteTarget.id] || 0) > 0 && (
                <span className="block mt-2 text-rose-600 dark:text-rose-400 font-medium">
                  Diqqat: ushbu bo‘limda {dishCountByCategory[deleteTarget.id]} ta taom bor. Avval
                  ularni boshqa bo‘limga o‘tkazing yoki o‘chiring.
                </span>
              )}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-medium cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={deleting || (dishCountByCategory[deleteTarget.id] || 0) > 0}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                {deleting ? 'O‘chirilmoqda...' : 'Ha, o‘chirilsin'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
