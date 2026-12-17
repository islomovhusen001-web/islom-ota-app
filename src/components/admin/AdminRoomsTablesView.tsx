import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  Settings2,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Users,
  ArrowRightLeft,
  Lock,
  Unlock,
  X,
  Banknote,
  CreditCard,
  Smartphone,
  CheckCircle2,
  Clock,
  Receipt,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { computeTableRuntimeState, getTableStatusMeta, TableRuntimeState } from '../../lib/tableStatus';
import { formatCurrency, formatDateTime } from '../../lib/format';
import { uploadCafeImage } from '../../lib/storageUpload';
import {
  moveTableToRoom,
  removeRoom,
  removeTable,
  saveRoom,
  saveTable,
  settleTableSessionOrders,
  toggleRoomActive,
  toggleTableClosed,
  updateOrderByAdmin,
} from '../../lib/posActions';
import { DiningTable, OrderStatus, PaymentMethod, Room, TableVisualStatus } from '../../types/pos';

const ALL_STATUSES: TableVisualStatus[] = [
  "Bo'sh",
  'Band',
  'Buyurtma kutilmoqda',
  'Buyurtma tayyor',
  'Yopilgan',
];

export function AdminRoomsTablesView() {
  const { rooms, tables, orders, tableSessions, cafeSettings, posSession, pushToast } = usePos();
  const actorName = posSession?.displayName || 'Admin';

  const [subTab, setSubTab] = useState<'MONITOR' | 'MANAGE'>('MONITOR');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('ALL');

  // Table inspection modal state
  const [inspectedTableId, setInspectedTableId] = useState<string | null>(null);
  const [settling, setSettling] = useState(false);

  // Room form modal state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomImageUrl, setRoomImageUrl] = useState('');
  const [roomIsActive, setRoomIsActive] = useState(true);
  const [roomSortOrder, setRoomSortOrder] = useState('1');
  const [roomInitialTables, setRoomInitialTables] = useState('4');
  const [uploadingRoomImg, setUploadingRoomImg] = useState(false);
  const [savingRoom, setSavingRoom] = useState(false);

  // Table form modal state
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [tableRoomId, setTableRoomId] = useState('');
  const [tableName, setTableName] = useState('');
  const [tableCapacity, setTableCapacity] = useState('4');
  const [tableIsClosed, setTableIsClosed] = useState(false);
  const [tableSortOrder, setTableSortOrder] = useState('1');
  const [savingTable, setSavingTable] = useState(false);

  // Delete confirmation state
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState<Room | null>(null);
  const [confirmDeleteTable, setConfirmDeleteTable] = useState<DiningTable | null>(null);

  const tableRuntimeList = useMemo(() => {
    return tables.map((t) => computeTableRuntimeState(t, orders, tableSessions));
  }, [tables, orders, tableSessions]);

  const runtimeByTableId = useMemo(() => {
    const map: Record<string, TableRuntimeState> = {};
    for (const item of tableRuntimeList) {
      map[item.table.id] = item;
    }
    return map;
  }, [tableRuntimeList]);

  const statusCounts = useMemo(() => {
    const counts: Record<TableVisualStatus, number> = {
      "Bo'sh": 0,
      Band: 0,
      'Buyurtma kutilmoqda': 0,
      'Buyurtma tayyor': 0,
      Yopilgan: 0,
    };
    for (const item of tableRuntimeList) {
      counts[item.status] += 1;
    }
    return counts;
  }, [tableRuntimeList]);

  const visibleRooms = useMemo(() => {
    if (selectedRoomFilter === 'ALL') return rooms;
    return rooms.filter((r) => r.id === selectedRoomFilter);
  }, [rooms, selectedRoomFilter]);

  const inspectedState = inspectedTableId ? runtimeByTableId[inspectedTableId] || null : null;

  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomName('');
    setRoomImageUrl('');
    setRoomIsActive(true);
    setRoomSortOrder(String(rooms.length + 1));
    setRoomInitialTables('4');
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: Room) => {
    setEditingRoom(room);
    setRoomName(room.name);
    setRoomImageUrl(room.imageUrl || '');
    setRoomIsActive(room.isActive);
    setRoomSortOrder(String(room.sortOrder));
    setRoomInitialTables('0');
    setRoomModalOpen(true);
  };

  const handleRoomImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRoomImg(true);
    try {
      const { url } = await uploadCafeImage(file, 'rooms', editingRoom?.id || `r_${Date.now()}`);
      setRoomImageUrl(url);
      pushToast({ type: 'success', title: 'Xona rasmi yuklandi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Rasm yuklanmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setUploadingRoomImg(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRoom(true);
    try {
      await saveRoom(
        {
          id: editingRoom?.id,
          name: roomName,
          imageUrl: roomImageUrl,
          isActive: roomIsActive,
          sortOrder: Number(roomSortOrder) || 1,
          initialTableCount: editingRoom ? 0 : Number(roomInitialTables) || 0,
        },
        actorName
      );
      setRoomModalOpen(false);
      pushToast({
        type: 'success',
        title: editingRoom ? 'Xona yangilandi' : 'Yangi xona yaratildi',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Saqlab bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSavingRoom(false);
    }
  };

  const openCreateTable = (room: Room) => {
    const countInRoom = tables.filter((t) => t.roomId === room.id).length;
    setEditingTable(null);
    setTableRoomId(room.id);
    setTableName(`${countInRoom + 1}-stol`);
    setTableCapacity('4');
    setTableIsClosed(false);
    setTableSortOrder(String(countInRoom + 1));
    setTableModalOpen(true);
  };

  const openEditTable = (table: DiningTable) => {
    setEditingTable(table);
    setTableRoomId(table.roomId);
    setTableName(table.name);
    setTableCapacity(String(table.capacity));
    setTableIsClosed(table.isClosed);
    setTableSortOrder(String(table.sortOrder));
    setTableModalOpen(true);
  };

  const handleSaveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoom = rooms.find((r) => r.id === tableRoomId);
    if (!targetRoom) {
      pushToast({ type: 'error', title: 'Xona tanlanmagan' });
      return;
    }
    setSavingTable(true);
    try {
      await saveTable(
        {
          id: editingTable?.id,
          room: targetRoom,
          name: tableName,
          capacity: Number(tableCapacity) || 4,
          isClosed: tableIsClosed,
          sortOrder: Number(tableSortOrder) || 1,
        },
        actorName
      );
      setTableModalOpen(false);
      pushToast({
        type: 'success',
        title: editingTable ? 'Stol yangilandi' : 'Yangi stol qo‘shildi',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Stol saqlanmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSavingTable(false);
    }
  };

  const handleMoveTable = async (table: DiningTable, nextRoomId: string) => {
    if (table.roomId === nextRoomId) return;
    const targetRoom = rooms.find((r) => r.id === nextRoomId);
    if (!targetRoom) return;
    try {
      await moveTableToRoom(table, targetRoom, actorName);
      pushToast({
        type: 'success',
        title: `Stol ko‘chirildi: ${targetRoom.name}`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Ko‘chirib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    }
  };

  const handleDeleteRoomConfirmed = async () => {
    if (!confirmDeleteRoom) return;
    const roomTables = tables.filter((t) => t.roomId === confirmDeleteRoom.id);
    try {
      await removeRoom(confirmDeleteRoom, roomTables, actorName);
      setConfirmDeleteRoom(null);
      pushToast({ type: 'success', title: 'Xona o‘chirildi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'O‘chirib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    }
  };

  const handleDeleteTableConfirmed = async () => {
    if (!confirmDeleteTable) return;
    try {
      await removeTable(confirmDeleteTable, actorName);
      setConfirmDeleteTable(null);
      pushToast({ type: 'success', title: 'Stol o‘chirildi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'O‘chirib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    }
  };

  const handleSettleWholeTable = async (
    state: TableRuntimeState,
    method: PaymentMethod,
    confirmDigital = false
  ) => {
    setSettling(true);
    try {
      await settleTableSessionOrders({
        session: state.activeSession,
        activeOrders: state.activeOrders,
        paymentMethod: method,
        confirmDigitalPayment: confirmDigital,
        actorName,
      });
      if ((method === 'Click' || method === 'Payme') && !confirmDigital) {
        pushToast({
          type: 'info',
          title: `${method} to‘lovi kutilmoqda`,
          message: 'Pul tushgani tasdiqlangach stol avtomatik bo‘shaydi.',
        });
      } else {
        pushToast({
          type: 'success',
          title: `${state.table.name} hisobi yopildi`,
          message: 'Stol avtomatik ravishda «Bo‘sh» holatiga qaytdi.',
        });
        setInspectedTableId(null);
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Hisobni yopib bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSettling(false);
    }
  };

  const handleOrderStatusInModal = async (orderId: string, nextStatus: OrderStatus) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    setSettling(true);
    try {
      await updateOrderByAdmin({
        order,
        newStatus: nextStatus,
        actorName,
      });
      pushToast({ type: 'success', title: `${order.orderNumber}: ${nextStatus}` });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Yangilab bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSettling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
            Xonalar va stollar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real vaqtdagi stollar xaritasi, faol hisoblar va zallarni boshqarish
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] self-start">
          <button
            type="button"
            onClick={() => setSubTab('MONITOR')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
              subTab === 'MONITOR'
                ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Stollar monitoringi</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('MANAGE')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
              subTab === 'MANAGE'
                ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Xonalarni boshqarish</span>
          </button>
        </div>
      </div>

      {subTab === 'MONITOR' ? (
        <div className="space-y-5">
          {/* Status Legend + Room Filter */}
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {ALL_STATUSES.map((st) => {
                const meta = getTableStatusMeta(st);
                return (
                  <div key={st} className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${meta.dotClass}`} />
                    <span className="font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                      {meta.label}
                    </span>
                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                      ({statusCounts[st]})
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[#E6DFD3]/60 dark:border-[#1E3252]">
              <button
                type="button"
                onClick={() => setSelectedRoomFilter('ALL')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  selectedRoomFilter === 'ALL'
                    ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                    : 'bg-[#FAF7F2] dark:bg-[#070F1D] text-slate-600 dark:text-slate-300'
                }`}
              >
                Barcha xonalar ({rooms.length})
              </button>
              {rooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoomFilter(room.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    selectedRoomFilter === room.id
                      ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A]'
                      : 'bg-[#FAF7F2] dark:bg-[#070F1D] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {room.name}
                  {!room.isActive ? ' (Nofaol)' : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Room-by-Room Table Map */}
          {visibleRooms.length === 0 ? (
            <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-10 text-center text-sm text-slate-500">
              Xonalar topilmadi. «Xonalarni boshqarish» bo‘limidan yangi xona qo‘shing.
            </div>
          ) : (
            <div className="space-y-6">
              {visibleRooms.map((room) => {
                const roomTables = tables.filter((t) => t.roomId === room.id);
                const busyCount = roomTables.filter((t) => {
                  const st = runtimeByTableId[t.id]?.status;
                  return st && st !== "Bo'sh" && st !== 'Yopilgan';
                }).length;

                return (
                  <section
                    key={room.id}
                    className={`bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl p-5 space-y-4 ${
                      !room.isActive ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {room.imageUrl && (
                          <img
                            src={room.imageUrl}
                            alt={room.name}
                            className="w-12 h-12 rounded-xl object-cover border border-[#E6DFD3] dark:border-[#1E3252] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6] truncate">
                            {room.name}
                            {!room.isActive && (
                              <span className="ml-2 text-xs font-sans font-normal text-slate-400">
                                (Nofaol)
                              </span>
                            )}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                            {roomTables.length} ta stol · {busyCount} tasi band
                          </p>
                        </div>
                      </div>
                    </div>

                    {roomTables.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4">
                        Ushbu xonada hali stollar mavjud emas.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                        {roomTables.map((table) => {
                          const rt = runtimeByTableId[table.id] || computeTableRuntimeState(table, orders, tableSessions);
                          const meta = getTableStatusMeta(rt.status);

                          return (
                            <button
                              key={table.id}
                              type="button"
                              onClick={() => setInspectedTableId(table.id)}
                              className={`text-left rounded-2xl p-4 border-2 transition-all hover:shadow-md cursor-pointer flex flex-col justify-between min-h-[148px] ${meta.cardBorderClass} ${meta.bgTintClass}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-lg font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                                    {table.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                    <Users className="w-3 h-3" />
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
                                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                                      {rt.orderCount} ta buyurtma
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      <span>
                                        {rt.lastOrderAtMillis
                                          ? new Date(rt.lastOrderAtMillis).toLocaleTimeString('uz-UZ', {
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })
                                          : ''}
                                      </span>
                                    </span>
                                    <span className="text-sm font-bold font-mono-num text-[#0B172A] dark:text-[#D4AF37]">
                                      {formatCurrency(rt.totalAmount, cafeSettings.currency)}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 text-xs text-slate-500 dark:text-slate-400">
                                  {rt.status === 'Yopilgan'
                                    ? 'Stol vaqtincha yopilgan'
                                    : 'Mijoz kutmoqda · Bosib tekshiring'}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* MANAGE TAB: Rooms & Tables CRUD */
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreateRoom}
              className="px-4 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Yangi xona qo‘shish</span>
            </button>
          </div>

          <div className="space-y-5">
            {rooms.map((room) => {
              const roomTables = tables.filter((t) => t.roomId === room.id);
              return (
                <div
                  key={room.id}
                  className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl overflow-hidden"
                >
                  {/* Room Header */}
                  <div className="p-4 sm:p-5 border-b border-[#E6DFD3] dark:border-[#1E3252] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2]/60 dark:bg-[#070F1D]/60">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {room.imageUrl ? (
                        <img
                          src={room.imageUrl}
                          alt={room.name}
                          className="w-14 h-14 rounded-2xl object-cover border border-[#E6DFD3] dark:border-[#1E3252] shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-[#0B172A] text-[#D4AF37] font-display text-lg font-bold flex items-center justify-center shrink-0">
                          {room.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6] truncate">
                            {room.name}
                          </h3>
                          <span
                            className={`text-xs font-semibold ${
                              room.isActive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            · {room.isActive ? 'Faol' : 'Nofaol'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Tartib #{room.sortOrder} · {roomTables.length} ta stol
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCreateTable(room)}
                        className="px-3.5 py-2 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Stol qo‘shish</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleRoomActive(room, actorName)}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold cursor-pointer"
                      >
                        {room.isActive ? 'Nofaol qilish' : 'Faollashtirish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditRoom(room)}
                        className="p-2 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] cursor-pointer"
                        aria-label="Xonani tahrirlash"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteRoom(room)}
                        className="p-2 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] hover:border-rose-400 text-rose-600 cursor-pointer"
                        aria-label="Xonani o‘chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Tables inside room */}
                  {roomTables.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Bu xonada hali stol yo‘q. Yuqoridagi «Stol qo‘shish» tugmasi orqali yarating.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E6DFD3]/60 dark:divide-[#1E3252]">
                      {roomTables.map((tbl) => (
                        <div
                          key={tbl.id}
                          className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-3 h-3 rounded-full shrink-0 ${
                                tbl.isClosed ? 'bg-slate-400' : 'bg-emerald-500'
                              }`}
                            />
                            <div>
                              <p className="text-sm font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                                {tbl.name}
                                {tbl.isClosed && (
                                  <span className="ml-2 text-xs font-normal text-slate-400">
                                    (Yopilgan)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Sig‘im: {tbl.capacity} kishi · Tartib #{tbl.sortOrder}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {rooms.length > 1 && (
                              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252]">
                                <ArrowRightLeft className="w-3.5 h-3.5 text-[#C99A3B]" />
                                <select
                                  value={tbl.roomId}
                                  onChange={(e) => handleMoveTable(tbl, e.target.value)}
                                  aria-label="Boshqa xonaga ko‘chirish"
                                  className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
                                >
                                  {rooms.map((r) => (
                                    <option key={r.id} value={r.id} className="text-slate-900">
                                      {r.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleTableClosed(tbl, actorName)}
                              className="px-3 py-1.5 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              {tbl.isClosed ? (
                                <>
                                  <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Ochish</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Yopish</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditTable(tbl)}
                              className="p-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] cursor-pointer"
                              aria-label="Stolni tahrirlash"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTable(tbl)}
                              className="p-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-rose-400 text-rose-600 cursor-pointer"
                              aria-label="Stolni o‘chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Inspected Table Orders & Bulk Settlement Modal */}
      {inspectedState && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-2xl w-full p-6 my-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6DFD3] dark:border-[#1E3252] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#C99A3B]">
                  {inspectedState.table.roomName} · {inspectedState.table.capacity} kishilik ·{' '}
                  {getTableStatusMeta(inspectedState.status).label}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6] mt-0.5">
                  {inspectedState.table.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTableId(null)}
                className="p-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectedState.activeOrders.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <Receipt className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Hozirda ushbu stolda faol buyurtmalar yo‘q.
                </p>
                <button
                  type="button"
                  onClick={() => toggleTableClosed(inspectedState.table, actorName)}
                  className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold cursor-pointer"
                >
                  {inspectedState.table.isClosed ? 'Stolni qayta ochish' : 'Stolni yopib qo‘yish'}
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {inspectedState.activeOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-2xl border border-[#E6DFD3] dark:border-[#1E3252] p-4 space-y-2.5 bg-[#FAF7F2]/60 dark:bg-[#070F1D]/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono-num text-sm font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                            {ord.orderNumber} · {ord.waiterName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatDateTime(ord.createdAt)} · Holat: <strong>{ord.status}</strong>
                          </p>
                        </div>
                        <p className="font-mono-num text-base font-bold text-[#C99A3B]">
                          {formatCurrency(ord.totalAmount, cafeSettings.currency)}
                        </p>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        {ord.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between font-mono-num">
                            <span>
                              {it.dishName} × {it.quantity}
                            </span>
                            <span>{formatCurrency(it.lineTotal, cafeSettings.currency)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {(['Tayyorlanmoqda', 'Tayyor', 'Yetkazildi', 'Bekor qilindi'] as OrderStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={settling || ord.status === st}
                              onClick={() => handleOrderStatusInModal(ord.id, st)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer disabled:opacity-50 ${
                                ord.status === st
                                  ? 'bg-[#0B172A] text-white border-[#0B172A] dark:bg-[#C99A3B] dark:text-[#0B172A]'
                                  : 'bg-white dark:bg-[#0E1A2E] border-[#E6DFD3] dark:border-[#1E3252]'
                              }`}
                            >
                              {st}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-[#E6DFD3] dark:border-[#1E3252] pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                      Stolning jami faol hisobi ({inspectedState.orderCount} ta buyurtma)
                    </span>
                    <span className="text-2xl font-bold font-mono-num text-[#C99A3B]">
                      {formatCurrency(inspectedState.totalAmount, cafeSettings.currency)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      disabled={settling}
                      onClick={() => handleSettleWholeTable(inspectedState, 'Naqd pul', true)}
                      className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-emerald-500 bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Banknote className="w-4 h-4 text-emerald-600" />
                      <span>Naqd yopish</span>
                    </button>
                    <button
                      type="button"
                      disabled={settling}
                      onClick={() => handleSettleWholeTable(inspectedState, 'Plastik karta', true)}
                      className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-sky-500 bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4 text-sky-600" />
                      <span>Karta yopish</span>
                    </button>
                    <button
                      type="button"
                      disabled={settling}
                      onClick={() => handleSettleWholeTable(inspectedState, 'Click', true)}
                      className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-[#C99A3B]" />
                      <span>Click tasdiqlash</span>
                    </button>
                    <button
                      type="button"
                      disabled={settling}
                      onClick={() => handleSettleWholeTable(inspectedState, 'Payme', true)}
                      className="py-2.5 px-3 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] hover:border-[#C99A3B] bg-[#FAF7F2] dark:bg-[#070F1D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#C99A3B]" />
                      <span>Payme tasdiqlash</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Room Create/Edit Modal */}
      {roomModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveRoom}
            className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                {editingRoom ? 'Xonani tahrirlash' : 'Yangi xona qo‘shish'}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="p-1.5 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Xona / Zal nomi
              </label>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                required
                maxLength={80}
                placeholder="Masalan: VIP xona, 1-zal, Yozgi ayvon"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Tartib raqami
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={roomSortOrder}
                  onChange={(e) => setRoomSortOrder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num"
                />
              </div>

              {!editingRoom && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Boshlang‘ich stollar soni
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={roomInitialTables}
                    onChange={(e) => setRoomInitialTables(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Xona rasmi (ixtiyoriy)
              </label>
              <div className="flex items-center gap-3">
                {roomImageUrl && (
                  <img
                    src={roomImageUrl}
                    alt="Xona"
                    className="w-14 h-14 rounded-xl object-cover border border-[#E6DFD3]"
                  />
                )}
                <label className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#C99A3B]" />
                  <span>{uploadingRoomImg ? 'Yuklanmoqda...' : 'Rasm yuklash'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleRoomImageUpload}
                    className="hidden"
                  />
                </label>
                {roomImageUrl && (
                  <button
                    type="button"
                    onClick={() => setRoomImageUrl('')}
                    className="text-xs text-rose-600 cursor-pointer"
                  >
                    Olib tashlash
                  </button>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={roomIsActive}
                onChange={(e) => setRoomIsActive(e.target.checked)}
                className="rounded accent-[#C99A3B]"
              />
              <span>Xona faol (ofitsiantlar ko‘ra oladi)</span>
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-medium cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={savingRoom || uploadingRoomImg}
                className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingRoom ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table Create/Edit Modal */}
      {tableModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTable}
            className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                {editingTable ? 'Stolni tahrirlash' : 'Yangi stol qo‘shish'}
              </h3>
              <button
                type="button"
                onClick={() => setTableModalOpen(false)}
                className="p-1.5 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Xona
              </label>
              <select
                value={tableRoomId}
                onChange={(e) => setTableRoomId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Stol nomi / raqami
              </label>
              <input
                type="text"
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                required
                maxLength={60}
                placeholder="Masalan: 1-stol, VIP-2"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Sig‘imi (kishi)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={tableCapacity}
                  onChange={(e) => setTableCapacity(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Tartib raqami
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={tableSortOrder}
                  onChange={(e) => setTableSortOrder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={tableIsClosed}
                onChange={(e) => setTableIsClosed(e.target.checked)}
                className="rounded accent-[#C99A3B]"
              />
              <span>Stol vaqtincha yopilgan (kulrang)</span>
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTableModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-medium cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={savingTable}
                className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingTable ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Room Confirmation */}
      {confirmDeleteRoom && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              Xonani o‘chirish
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>«{confirmDeleteRoom.name}»</strong> xonasini va uning ichidagi barcha{' '}
              {tables.filter((t) => t.roomId === confirmDeleteRoom.id).length} ta stolni
              o‘chirmoqchimisiz?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteRoom(null)}
                className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-medium cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleDeleteRoomConfirmed}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Ha, o‘chirilsin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Table Confirmation */}
      {confirmDeleteTable && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              Stolni o‘chirish
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>
                {confirmDeleteTable.roomName} · {confirmDeleteTable.name}
              </strong>{' '}
              stolini o‘chirmoqchimisiz?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteTable(null)}
                className="px-4 py-2 rounded-xl border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-medium cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleDeleteTableConfirmed}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Ha, o‘chirilsin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
