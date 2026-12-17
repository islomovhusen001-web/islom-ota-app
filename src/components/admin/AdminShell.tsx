import React, { useState } from 'react';
import {
  LayoutDashboard,
  Utensils,
  FolderKanban,
  Armchair,
  ClipboardList,
  Users,
  Wallet,
  Receipt,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Lock,
  Menu,
  X,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { BrandMark } from '../BrandMark';
import { PWAInstallButton } from '../PWAInstallButton';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminMenuView } from './AdminMenuView';
import { AdminCategoriesView } from './AdminCategoriesView';
import { AdminRoomsTablesView } from './AdminRoomsTablesView';
import { AdminOrdersView } from './AdminOrdersView';
import { AdminWaitersView } from './AdminWaitersView';
import { AdminPaymentsView } from './AdminPaymentsView';
import { AdminExpensesView } from './AdminExpensesView';
import { AdminReportsView } from './AdminReportsView';
import { AdminSettingsView } from './AdminSettingsView';

type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'menu'
  | 'categories'
  | 'rooms'
  | 'waiters'
  | 'payments'
  | 'expenses'
  | 'reports'
  | 'settings';

export function AdminShell() {
  const { cafeSettings, orders, tables, tableSessions, posSession, theme, toggleTheme, lockPosSession } =
    usePos();
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Yangi' || o.status === 'Tayyorlanmoqda'
  ).length;

  const busyTablesCount = tableSessions.filter((s) => s.status === 'Band').length;

  const unpaidOrdersCount = orders.filter(
    (o) => o.status !== 'Bekor qilindi' && o.paymentStatus !== "To'landi"
  ).length;

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'dashboard', label: 'Bosh sahifa', icon: LayoutDashboard },
    { id: 'orders', label: 'Buyurtmalar', icon: ClipboardList, count: pendingOrdersCount },
    { id: 'menu', label: 'Taomlar', icon: Utensils },
    { id: 'categories', label: 'Kategoriyalar', icon: FolderKanban },
    {
      id: 'rooms',
      label: 'Xonalar va stollar',
      icon: Armchair,
      count: busyTablesCount > 0 ? busyTablesCount : tables.length > 0 ? undefined : 0,
    },
    { id: 'waiters', label: 'Ofitsiantlar', icon: Users },
    { id: 'payments', label: 'To‘lovlar', icon: Wallet, count: unpaidOrdersCount },
    { id: 'expenses', label: 'Xarajatlar', icon: Receipt },
    { id: 'reports', label: 'Hisobotlar', icon: BarChart3 },
    { id: 'settings', label: 'Sozlamalar', icon: Settings },
  ];

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#FAF7F2] dark:bg-[#070F1D]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B172A] text-[#F5EFE6] border-r border-[#1E3252]">
        <div className="p-5 flex items-center gap-3 border-b border-white/10">
          <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="md" />
          <div className="min-w-0">
            <p className="font-display text-xl font-bold text-white truncate">
              {cafeSettings.cafeName}
            </p>
            <p className="text-[11px] text-[#D4AF37]">Admin boshqaruvi</p>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C99A3B] text-[#0B172A] font-semibold'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      active ? 'text-[#0B172A]' : 'text-[#D4AF37]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <PWAInstallButton variant="sidebar" />
          <p className="text-xs text-slate-400 truncate px-1">{posSession?.displayName}</p>
          <button
            type="button"
            onClick={lockPosSession}
            className="w-full py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Panelni qulflash</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B172A] text-[#F5EFE6] flex flex-col h-full z-10">
            <div className="p-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="sm" />
                <span className="font-display text-lg font-bold text-white truncate">
                  {cafeSettings.cafeName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-[#C99A3B] text-[#0B172A] font-semibold' : 'text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="font-mono-num text-xs font-bold">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10 space-y-2.5">
              <PWAInstallButton variant="sidebar" />
              <button
                type="button"
                onClick={lockPosSession}
                className="w-full py-2.5 rounded-xl bg-white/10 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Panelni qulflash</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#FAF7F2]/90 dark:bg-[#070F1D]/90 backdrop-blur-md border-b border-[#E6DFD3] dark:border-[#1E3252] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyuni ochish"
              className="lg:hidden p-2 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#0B172A] dark:text-[#F5EFE6] truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton variant="compact" />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Mavzuni almashtirish"
              className="p-2.5 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-[#0B172A] dark:text-[#F5EFE6] hover:border-[#C99A3B] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={lockPosSession}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold hover:border-[#C99A3B] cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#C99A3B]" />
              <span>Chiqish</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <AdminDashboardView onOpenOrders={() => setActiveTab('orders')} />
          )}
          {activeTab === 'orders' && <AdminOrdersView />}
          {activeTab === 'menu' && <AdminMenuView />}
          {activeTab === 'categories' && <AdminCategoriesView />}
          {activeTab === 'rooms' && <AdminRoomsTablesView />}
          {activeTab === 'waiters' && <AdminWaitersView />}
          {activeTab === 'payments' && <AdminPaymentsView />}
          {activeTab === 'expenses' && <AdminExpensesView />}
          {activeTab === 'reports' && <AdminReportsView />}
          {activeTab === 'settings' && <AdminSettingsView />}
        </main>
      </div>
    </div>
  );
}
