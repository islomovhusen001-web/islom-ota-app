import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Upload,
  FolderPlus,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { DishImage } from '../BrandMark';
import { formatCurrency } from '../../lib/format';
import {
  createCategory,
  removeDish,
  saveDish,
  toggleDishAvailability,
} from '../../lib/posActions';
import { DISH_GALLERY_PRESETS } from '../../lib/seedDefaults';
import { uploadCafeImage } from '../../lib/storageUpload';
import { Dish } from '../../types/pos';

export function AdminMenuView() {
  const { categories, dishes, cafeSettings, posSession, pushToast } = usePos();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // New Category form
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  // Dish modal
  const [showDishModal, setShowDishModal] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishPrice, setDishPrice] = useState('');
  const [dishCatId, setDishCatId] = useState('');
  const [dishImageUrl, setDishImageUrl] = useState(DISH_GALLERY_PRESETS[0].url);
  const [dishAvailable, setDishAvailable] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingDish, setSavingDish] = useState(false);
  const [confirmDeleteDish, setConfirmDeleteDish] = useState<Dish | null>(null);

  const actorName = posSession?.displayName || 'Admin';

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dishes.filter((d) => {
      if (selectedCategoryId !== 'ALL' && d.categoryId !== selectedCategoryId) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dishes, selectedCategoryId, searchQuery]);

  const openAddDishModal = () => {
    setEditingDish(null);
    setDishName('');
    setDishDesc('');
    setDishPrice('');
    setDishCatId(categories[0]?.id || '');
    setDishImageUrl(DISH_GALLERY_PRESETS[0].url);
    setDishAvailable(true);
    setShowDishModal(true);
  };

  const openEditDishModal = (dish: Dish) => {
    setEditingDish(dish);
    setDishName(dish.name);
    setDishDesc(dish.description);
    setDishPrice(String(dish.price));
    setDishCatId(dish.categoryId);
    setDishImageUrl(dish.imageUrl);
    setDishAvailable(dish.isAvailable);
    setShowDishModal(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const res = await uploadCafeImage(file, 'dishes', editingDish?.id || 'new');
      setDishImageUrl(res.url);
      pushToast({
        type: 'success',
        title: 'Rasm yuklandi',
        message:
          res.source === 'firebase-storage'
            ? 'Rasm Firebase Storage bulutiga saqlandi.'
            : 'Rasm bulutli sinxronizatsiya uchun tayyorlandi.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Rasm yuklanmadi',
        message: err instanceof Error ? err.message : 'Xatolik yuz berdi.',
      });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === dishCatId);
    if (!cat) {
      pushToast({ type: 'error', title: 'Kategoriyani tanlang' });
      return;
    }

    setSavingDish(true);
    try {
      await saveDish(
        {
          id: editingDish?.id,
          name: dishName,
          description: dishDesc,
          price: Number(dishPrice),
          category: cat,
          imageUrl: dishImageUrl,
          isAvailable: dishAvailable,
        },
        actorName
      );
      setShowDishModal(false);
      pushToast({
        type: 'success',
        title: editingDish ? 'Taom yangilandi' : 'Yangi taom qo‘shildi',
        message: 'Barcha ofitsiant telefonlarida darhol ko‘rinadi.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Saqlashda xatolik',
        message: err instanceof Error ? err.message : 'Xatolik yuz berdi.',
      });
    } finally {
      setSavingDish(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const id = await createCategory(newCatName, categories.length + 1, actorName);
      setNewCatName('');
      setShowCatModal(false);
      setDishCatId(id);
      pushToast({ type: 'success', title: 'Kategoriya yaratildi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Xatolik',
        message: err instanceof Error ? err.message : 'Kategoriya yaratilmadi.',
      });
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteDish = async () => {
    if (!confirmDeleteDish) return;
    try {
      await removeDish(confirmDeleteDish, actorName);
      pushToast({ type: 'success', title: 'Taom o‘chirildi' });
      setConfirmDeleteDish(null);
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            Taomlar va menyu boshqaruvi
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Narx va taom o‘zgarishlari barcha ofitsiantlarda avtomatik yangilanadi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCatModal(true)}
            className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-medium text-[#0B172A] dark:text-[#F5EFE6] hover:border-[#C99A3B] flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-[#C99A3B]" />
            <span>Kategoriya yaratish</span>
          </button>
          <button
            type="button"
            onClick={openAddDishModal}
            className="px-4 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold flex items-center gap-2 hover:opacity-95 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Yangi taom qo‘shish</span>
          </button>
        </div>
      </div>

      {/* Search & Categories */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Taom nomi yoki tavsif bo‘yicha qidirish..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategoryId === 'ALL'
                ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                : 'bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-slate-600 dark:text-slate-300'
            }`}
          >
            Barchasi ({dishes.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategoryId === cat.id
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                  : 'bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Dish Grid */}
      {filteredDishes.length === 0 ? (
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
            Tanlangan filtr bo‘yicha taom topilmadi.
          </p>
          <button
            type="button"
            onClick={openAddDishModal}
            className="px-4 py-2 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer"
          >
            Taom qo‘shish
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredDishes.map((dish) => (
            <div
              key={dish.id}
              className={`bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden flex flex-col justify-between transition-opacity ${
                !dish.isAvailable ? 'opacity-70' : ''
              }`}
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#0B172A]">
                  <DishImage src={dish.imageUrl} alt={dish.name} />
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span>{dish.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        dish.isAvailable
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-rose-600 dark:text-rose-400 font-medium'
                      }
                    >
                      {dish.isAvailable ? 'Mavjud' : 'Sotuvda yo‘q'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0B172A] dark:text-[#F5EFE6] line-clamp-1">
                    {dish.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 min-h-[2rem]">
                    {dish.description || 'Tavsif kiritilmagan'}
                  </p>
                  <p className="text-lg font-bold font-mono-num text-[#C99A3B] mt-3">
                    {formatCurrency(dish.price, cafeSettings.currency)}
                  </p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#E6DFD3] dark:border-[#1E3252] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleDishAvailability(dish, actorName)}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {dish.isAvailable ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>To‘xtatish</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Faollashtirish</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditDishModal(dish)}
                    aria-label="Tahrirlash"
                    className="p-2 rounded-lg text-slate-500 hover:text-[#0B172A] dark:hover:text-white hover:bg-[#FAF7F2] dark:hover:bg-[#132645] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDish(dish)}
                    aria-label="O‘chirish"
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                Yangi kategoriya yaratish
              </h3>
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Kategoriya nomi
                </label>
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Masalan: Somsalar"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="px-5 py-2 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer"
                >
                  {savingCat ? 'Saqlanmoqda...' : 'Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Dish Modal */}
      {showDishModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl max-w-lg w-full p-6 my-8">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                {editingDish ? 'Taomni tahrirlash' : 'Yangi taom qo‘shish'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDishModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDish} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Taom nomi
                  </label>
                  <input
                    type="text"
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="Masalan: Samarqand oshi"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Narxi ({cafeSettings.currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={dishPrice}
                    onChange={(e) => setDishPrice(e.target.value)}
                    placeholder="45000"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num focus:outline-none focus:border-[#C99A3B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Kategoriya
                </label>
                <select
                  value={dishCatId}
                  onChange={(e) => setDishCatId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Taom haqida qisqacha ma’lumot
                </label>
                <textarea
                  rows={2}
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  placeholder="Tarkibi va porsiya haqida..."
                  maxLength={300}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                  Taom rasmi (Bulutga yuklash yoki tayyor galereyadan tanlash)
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0 border border-[#E6DFD3] dark:border-[#1E3252]">
                    <DishImage src={dishImageUrl} alt={dishName || 'Taom'} />
                  </div>
                  <div className="flex-1 space-y-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold cursor-pointer hover:border-[#C99A3B]">
                      <Upload className="w-3.5 h-3.5 text-[#C99A3B]" />
                      <span>{uploadingImg ? 'Yuklanmoqda...' : 'Fayldan rasm yuklash'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {DISH_GALLERY_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setDishImageUrl(preset.url)}
                          className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${
                            dishImageUrl === preset.url
                              ? 'border-[#C99A3B] bg-[#C99A3B]/10 text-[#0B172A] dark:text-[#D4AF37]'
                              : 'border-[#E6DFD3] dark:border-[#1E3252] text-slate-500'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#0B172A] dark:text-[#F5EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishAvailable}
                  onChange={(e) => setDishAvailable(e.target.checked)}
                  className="rounded accent-[#C99A3B] w-4 h-4"
                />
                <span>Sotuvda mavjud</span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDishModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={savingDish || uploadingImg}
                  className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingDish ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Dish */}
      {confirmDeleteDish && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-[#0B172A] dark:text-[#F5EFE6] mb-2">
              Taomni o‘chirish
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
              «{confirmDeleteDish.name}» menyudan butunlay o‘chirilsinmi? Eski buyurtmalar tarixidagi
              yozuvlar saqlanib qoladi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteDish(null)}
                className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleDeleteDish}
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
