import React, { useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  KeyRound,
  LogOut,
  Sun,
  Moon,
  Lock,
  ArrowRight,
  Smartphone,
  Eye,
  EyeOff,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';
import {
  verifyInitialAdminPasscode,
  verifyPasswordOnServer,
} from '../lib/securityApi';
import { setAdminPassword, setWaiterFirstPassword, writeAuditLog } from '../lib/posActions';
import { Waiter } from '../types/pos';

export function AuthGateScreen() {
  const {
    authReady,
    firebaseUser,
    isCloudAdmin,
    isStaffAuthorized,
    checkingAccess,
    cafeSettings,
    securitySettings,
    waiters,
    theme,
    toggleTheme,
    signInWithGoogle,
    signOutCloud,
    linkTerminalWithCode,
    setPosSession,
    pushToast,
  } = usePos();

  const [roleTab, setRoleTab] = useState<'ADMIN' | 'OFITSIANT'>('ADMIN');
  const [inviteCode, setInviteCode] = useState('');
  const [linkingDevice, setLinkingDevice] = useState(false);

  // Admin login / first-setup states
  const [adminInput, setAdminInput] = useState('');
  const [adminNewPwd, setAdminNewPwd] = useState('');
  const [adminConfirmPwd, setAdminConfirmPwd] = useState('');
  const [needsAdminNewPassword, setNeedsAdminNewPassword] = useState(false);
  const [showAdminPwd, setShowAdminPwd] = useState(false);
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [adminError, setAdminError] = useState('');

  // Waiter login / first-setup states
  const [selectedWaiterId, setSelectedWaiterId] = useState<string>('');
  const [waiterPwd, setWaiterPwd] = useState('');
  const [waiterConfirmPwd, setWaiterConfirmPwd] = useState('');
  const [showWaiterPwd, setShowWaiterPwd] = useState(false);
  const [waiterSubmitting, setWaiterSubmitting] = useState(false);
  const [waiterError, setWaiterError] = useState('');

  const availableWaiters = waiters.filter((w) => w.isActive && !w.isBlocked);
  const selectedWaiter: Waiter | undefined = availableWaiters.find(
    (w) => w.id === selectedWaiterId
  );

  if (!authReady || checkingAccess) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF7F2] dark:bg-[#070F1D] p-6">
        <div className="w-12 h-12 rounded-2xl border-2 border-[#C99A3B] border-t-transparent animate-spin mb-4" />
        <p className="text-sm font-medium text-[#0B172A] dark:text-[#F5EFE6]">
          Bulutli POS tizimi yuklanmoqda...
        </p>
      </div>
    );
  }

  // Step 1: Cloud Authentication (Google Sign-In)
  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#070F1D] flex flex-col justify-between p-6 md:p-10">
        <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
          <div className="flex items-center gap-3">
            <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="md" />
            <span className="font-display text-2xl font-bold tracking-tight text-[#0B172A] dark:text-[#F5EFE6]">
              {cafeSettings.cafeName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Mavzuni almashtirish"
              className="p-2.5 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-[#0B172A] dark:text-[#F5EFE6] hover:border-[#C99A3B] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="max-w-4xl w-full mx-auto my-auto py-10 grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-[#0B172A] text-[#F5EFE6] rounded-3xl p-8 md:p-10 flex flex-col justify-between border border-[#1E3252]">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#D4AF37] uppercase mb-3">
                Professional Kafe Boshqaruv Tizimi
              </p>
              <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight text-white mb-4">
                {cafeSettings.cafeName}
              </h1>
              <p className="text-sm md:text-base text-slate-300 leading-relaxed max-w-lg">
                Buyurtmalar, ofitsiantlar, taomnoma narxlari, xarajatlar va moliyaviy hisobotlar
                barcha qurilmalarda real vaqt rejimida bulut orqali sinxronlanadi.
              </p>
            </div>

            <div className="mt-10 pt-6 border-t border-white/10 grid grid-cols-3 gap-4 text-xs text-slate-300">
              <div>
                <p className="font-semibold text-[#D4AF37] mb-1">Bulutli sinxronizatsiya</p>
                <p>Barcha telefonlarda bir zumda yangilanadi</p>
              </div>
              <div>
                <p className="font-semibold text-[#D4AF37] mb-1">Rollar himoyasi</p>
                <p>Admin va ofitsiant huquqlari alohida</p>
              </div>
              <div>
                <p className="font-semibold text-[#D4AF37] mb-1">Aniq moliya</p>
                <p>PDF va Excel hisobotlar bir tugmada</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#0E1A2E] rounded-3xl p-8 border border-[#E6DFD3] dark:border-[#1E3252] flex flex-col justify-center">
            <div className="flex justify-center mb-6">
              <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="lg" />
            </div>
            <h2 className="font-display text-2xl font-bold text-center text-[#0B172A] dark:text-[#F5EFE6] mb-2">
              Bulutli tizimga kirish
            </h2>
            <p className="text-sm text-center text-slate-600 dark:text-slate-300 mb-6">
              Ma’lumotlarni xavfsiz sinxronlash uchun Google hisobingiz orqali ulaning.
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-3.5 px-5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] font-semibold text-sm flex items-center justify-center gap-3 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Google orqali ulanish</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <footer className="text-center text-xs text-slate-500 dark:text-slate-400">
          {cafeSettings.cafeName} · Xavfsiz bulutli POS platformasi
        </footer>
      </div>
    );
  }

  // Step 2: If signed in with another Google account not yet linked to ISLOM OTA cafe
  if (!isStaffAuthorized) {
    const handleLinkSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAdminError('');
      setLinkingDevice(true);
      try {
        await linkTerminalWithCode(inviteCode);
      } catch (err) {
        setAdminError(err instanceof Error ? err.message : 'Kod tekshirilmadi.');
      } finally {
        setLinkingDevice(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#070F1D] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="sm" />
              <span className="font-display text-xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                {cafeSettings.cafeName}
              </span>
            </div>
            <button
              type="button"
              onClick={signOutCloud}
              className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Chiqish
            </button>
          </div>

          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] dark:bg-[#132645] text-[#C99A3B] flex items-center justify-center mb-4">
            <Smartphone className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6] mb-2">
            Qurilmani kafega ulash
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
            Siz <span className="font-medium text-[#0B172A] dark:text-white">{firebaseUser.email}</span>{' '}
            sifatida kirdingiz. Ofitsiant terminalini ulash uchun Admin bergan ulanish kodini kiriting.
          </p>

          <form onSubmit={handleLinkSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Terminal ulanish kodi (Masalan: OTA-4821)
              </label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="OTA-XXXX"
                required
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num uppercase focus:outline-none focus:border-[#C99A3B]"
              />
            </div>

            {adminError && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">{adminError}</p>
            )}

            <button
              type="submit"
              disabled={linkingDevice}
              className="w-full py-3 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {linkingDevice ? 'Tekshirilmoqda...' : 'Kafega ulanish'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Step 3: POS Role Lock Screen (ADMIN & OFITSIANT)
  const handleAdminInitialVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setAdminSubmitting(true);
    try {
      const result = await verifyInitialAdminPasscode(adminInput.trim());
      if (!result.valid) {
        setAdminError(
          result.error ||
            `Boshlang‘ich parol noto‘g‘ri.${
              typeof result.remainingAttempts === 'number'
                ? ` Qolgan urinish: ${result.remainingAttempts}`
                : ''
            }`
        );
        return;
      }
      setAdminInput('');
      setNeedsAdminNewPassword(true);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleAdminSetFirstPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    if (adminNewPwd.length < 4) {
      setAdminError('Yangi parol kamida 4 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (adminNewPwd === '5555') {
      setAdminError('Xavfsizlik uchun boshlang‘ich 5555 parolidan farqli parol tanlang.');
      return;
    }
    if (adminNewPwd !== adminConfirmPwd) {
      setAdminError('Parollar bir-biriga mos kelmadi.');
      return;
    }

    setAdminSubmitting(true);
    try {
      const displayName = firebaseUser.displayName || 'Bosh Admin';
      await setAdminPassword(adminNewPwd, displayName);
      setNeedsAdminNewPassword(false);
      setAdminNewPwd('');
      setAdminConfirmPwd('');
      setPosSession({ role: 'ADMIN', displayName });
      pushToast({
        type: 'success',
        title: 'Admin paroli o‘rnatildi',
        message: 'Endi tizimga har doim yangi parolingiz bilan kirasiz.',
      });
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Parolni saqlab bo‘lmadi.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setAdminSubmitting(true);
    try {
      const result = await verifyPasswordOnServer(
        adminInput,
        securitySettings.adminPasswordHash,
        securitySettings.adminPasswordSalt,
        'admin_root'
      );
      if (!result.valid) {
        setAdminError(
          result.error ||
            `Admin paroli noto‘g‘ri.${
              typeof result.remainingAttempts === 'number'
                ? ` Qolgan urinish: ${result.remainingAttempts}`
                : ''
            }`
        );
        return;
      }
      const displayName = firebaseUser.displayName || 'Bosh Admin';
      setAdminInput('');
      await writeAuditLog({
        actorRole: 'ADMIN',
        actorName: displayName,
        action: 'Admin tizimga kirdi',
        details: `${firebaseUser.email} orqali admin paneliga kirildi.`,
      });
      setPosSession({ role: 'ADMIN', displayName });
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Kirishda xatolik.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleWaiterAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaiterError('');
    if (!selectedWaiter) {
      setWaiterError('Iltimos, o‘z ismingizni tanlang.');
      return;
    }

    setWaiterSubmitting(true);
    try {
      if (!selectedWaiter.passwordSet) {
        if (waiterPwd.length < 4) {
          setWaiterError('Parol kamida 4 ta belgidan iborat bo‘lishi kerak.');
          return;
        }
        if (waiterPwd !== waiterConfirmPwd) {
          setWaiterError('Parollar bir-biriga mos kelmadi.');
          return;
        }
        await setWaiterFirstPassword(selectedWaiter, waiterPwd);
        setWaiterPwd('');
        setWaiterConfirmPwd('');
        setPosSession({
          role: 'OFITSIANT',
          waiterId: selectedWaiter.id,
          displayName: selectedWaiter.name,
        });
        pushToast({
          type: 'success',
          title: `Xush kelibsiz, ${selectedWaiter.name}`,
          message: 'Shaxsiy parolingiz xavfsiz saqlandi.',
        });
      } else {
        const result = await verifyPasswordOnServer(
          waiterPwd,
          selectedWaiter.passwordHash,
          selectedWaiter.passwordSalt,
          `waiter_${selectedWaiter.id}`
        );
        if (!result.valid) {
          setWaiterError(
            result.error ||
              `Parol noto‘g‘ri.${
                typeof result.remainingAttempts === 'number'
                  ? ` Qolgan urinish: ${result.remainingAttempts}`
                  : ''
              }`
          );
          return;
        }
        setWaiterPwd('');
        await writeAuditLog({
          actorRole: 'OFITSIANT',
          actorName: selectedWaiter.name,
          action: 'Ofitsiant tizimga kirdi',
          details: `${selectedWaiter.name} ofitsiant panelini ochdi.`,
        });
        setPosSession({
          role: 'OFITSIANT',
          waiterId: selectedWaiter.id,
          displayName: selectedWaiter.name,
        });
      }
    } catch (err) {
      setWaiterError(err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.');
    } finally {
      setWaiterSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#070F1D] flex flex-col justify-between p-4 sm:p-6 md:p-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="md" />
          <span className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6] truncate">
            {cafeSettings.cafeName}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 mr-1">
            {firebaseUser.email}
          </span>
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Mavzuni almashtirish"
            className="p-2.5 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-[#0B172A] dark:text-[#F5EFE6] hover:border-[#C99A3B] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={signOutCloud}
            className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-600 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Hisobdan chiqish</span>
          </button>
        </div>
      </header>

      <main className="max-w-lg w-full mx-auto my-auto py-8">
        <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="text-center mb-6">
            <div className="flex justify-center mb-4">
              <BrandMark logoUrl={cafeSettings.logoUrl} cafeName={cafeSettings.cafeName} size="lg" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
              {cafeSettings.cafeName}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Ish rejimini tanlang va parolingizni kiriting
            </p>
          </div>

          {/* Role Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#FAF7F2] dark:bg-[#070F1D] rounded-2xl border border-[#E6DFD3] dark:border-[#1E3252] mb-6">
            <button
              type="button"
              onClick={() => {
                setRoleTab('ADMIN');
                setAdminError('');
              }}
              className={`py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
                roleTab === 'ADMIN'
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>ADMIN</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleTab('OFITSIANT');
                setWaiterError('');
              }}
              className={`py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
                roleTab === 'OFITSIANT'
                  ? 'bg-[#0B172A] text-white dark:bg-[#C99A3B] dark:text-[#0B172A] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>OFITSIANT</span>
            </button>
          </div>

          {roleTab === 'ADMIN' ? (
            !isCloudAdmin ? (
              <div className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-center">
                <Lock className="w-8 h-8 text-[#C99A3B] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#0B172A] dark:text-[#F5EFE6] mb-1">
                  Admin paneliga ruxsat yo‘q
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Ushbu Google hisobi faqat ofitsiant terminali sifatida ulangan. Admin bo‘limiga
                  faqat kafe egasining Google hisobi orqali kirish mumkin.
                </p>
              </div>
            ) : !securitySettings.adminPasswordSet && !needsAdminNewPassword ? (
              <form onSubmit={handleAdminInitialVerify} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs text-slate-600 dark:text-slate-300">
                  Birinchi kirish uchun boshlang‘ich admin parolini kiriting (standart: <strong className="font-mono-num text-[#0B172A] dark:text-[#D4AF37]">5555</strong>). Kirgandan so‘ng yangi parol yaratish majburiy bo‘ladi.
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Boshlang‘ich parol
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPwd ? 'text' : 'password'}
                      value={adminInput}
                      onChange={(e) => setAdminInput(e.target.value)}
                      placeholder="••••"
                      required
                      className="w-full px-4 py-3 pr-11 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm font-mono-num focus:outline-none focus:border-[#C99A3B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPwd((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showAdminPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {adminError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{adminError}</p>
                )}

                <button
                  type="submit"
                  disabled={adminSubmitting}
                  className="w-full py-3.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{adminSubmitting ? 'Tekshirilmoqda...' : 'Davom etish'}</span>
                </button>
              </form>
            ) : !securitySettings.adminPasswordSet && needsAdminNewPassword ? (
              <form onSubmit={handleAdminSetFirstPassword} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200">
                  Xavfsizlik talabi: boshlang‘ich kod o‘rniga o‘zingizning doimiy maxfiy Admin parolingizni o‘rnating.
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Yangi Admin paroli
                  </label>
                  <input
                    type={showAdminPwd ? 'text' : 'password'}
                    value={adminNewPwd}
                    onChange={(e) => setAdminNewPwd(e.target.value)}
                    placeholder="Kamida 4 ta belgi"
                    required
                    className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Parolni tasdiqlang
                  </label>
                  <input
                    type={showAdminPwd ? 'text' : 'password'}
                    value={adminConfirmPwd}
                    onChange={(e) => setAdminConfirmPwd(e.target.value)}
                    placeholder="Qayta kiriting"
                    required
                    className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAdminPwd}
                    onChange={(e) => setShowAdminPwd(e.target.checked)}
                    className="rounded accent-[#C99A3B]"
                  />
                  <span>Parolni ko‘rsatish</span>
                </label>

                {adminError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{adminError}</p>
                )}

                <button
                  type="submit"
                  disabled={adminSubmitting}
                  className="w-full py-3.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  {adminSubmitting ? 'Saqlanmoqda...' : 'Parolni saqlash va kirish'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminPasswordLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Admin paroli
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPwd ? 'text' : 'password'}
                      value={adminInput}
                      onChange={(e) => setAdminInput(e.target.value)}
                      placeholder="Parolingizni kiriting"
                      required
                      className="w-full px-4 py-3 pr-11 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPwd((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showAdminPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {adminError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{adminError}</p>
                )}

                <button
                  type="submit"
                  disabled={adminSubmitting}
                  className="w-full py-3.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{adminSubmitting ? 'Tekshirilmoqda...' : 'Admin paneliga kirish'}</span>
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleWaiterAuthSubmit} className="space-y-4">
              {availableWaiters.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-center">
                  <p className="text-sm font-semibold text-[#0B172A] dark:text-[#F5EFE6] mb-1">
                    Faol ofitsiantlar topilmadi
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Ofitsiant hisobini faqat Admin panelidagi «Ofitsiantlar» bo‘limidan qo‘shish mumkin.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Ofitsiantni tanlang
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {availableWaiters.map((w) => {
                        const isSelected = w.id === selectedWaiterId;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              setSelectedWaiterId(w.id);
                              setWaiterPwd('');
                              setWaiterConfirmPwd('');
                              setWaiterError('');
                            }}
                            className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#0B172A] text-white border-[#0B172A] dark:bg-[#C99A3B] dark:text-[#0B172A] dark:border-[#C99A3B]'
                                : 'bg-[#FAF7F2] dark:bg-[#070F1D] border-[#E6DFD3] dark:border-[#1E3252] text-[#0B172A] dark:text-[#F5EFE6] hover:border-[#C99A3B]'
                            }`}
                          >
                            <p className="text-sm font-semibold truncate">{w.name}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                isSelected
                                  ? 'text-white/80 dark:text-[#0B172A]/80'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {w.passwordSet ? 'Parol o‘rnatilgan' : 'Birinchi kirish · Parol yaratish'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedWaiter && (
                    <>
                      {!selectedWaiter.passwordSet && (
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200">
                          Birinchi kirish: {selectedWaiter.name}, o‘zingiz uchun shaxsiy parol o‘rnating.
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          {selectedWaiter.passwordSet ? 'Shaxsiy parol' : 'Yangi parol yarating'}
                        </label>
                        <div className="relative">
                          <input
                            type={showWaiterPwd ? 'text' : 'password'}
                            value={waiterPwd}
                            onChange={(e) => setWaiterPwd(e.target.value)}
                            placeholder="Kamida 4 ta belgi"
                            required
                            className="w-full px-4 py-3 pr-11 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowWaiterPwd((s) => !s)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            {showWaiterPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {!selectedWaiter.passwordSet && (
                        <div>
                          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                            Parolni tasdiqlang
                          </label>
                          <input
                            type={showWaiterPwd ? 'text' : 'password'}
                            value={waiterConfirmPwd}
                            onChange={(e) => setWaiterConfirmPwd(e.target.value)}
                            placeholder="Qayta kiriting"
                            required
                            className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
                          />
                        </div>
                      )}
                    </>
                  )}

                  {waiterError && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">{waiterError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={waiterSubmitting || !selectedWaiter}
                    className="w-full py-3.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>
                      {waiterSubmitting
                        ? 'Kirilmoqda...'
                        : selectedWaiter && !selectedWaiter.passwordSet
                          ? 'Parolni saqlash va kirish'
                          : 'Ofitsiant paneliga kirish'}
                    </span>
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </main>

      <footer className="text-center text-xs text-slate-500 dark:text-slate-400">
        {cafeSettings.cafeName} · Real vaqt bulutli sinxronizatsiya faol
      </footer>
    </div>
  );
}
