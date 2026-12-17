import React, { useState } from 'react';
import { Upload, KeyRound, Save, History } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { BrandMark } from '../BrandMark';
import { setAdminPassword, updateCafeBranding } from '../../lib/posActions';
import { uploadCafeImage } from '../../lib/storageUpload';
import { verifyPasswordOnServer } from '../../lib/securityApi';
import { formatDateTime } from '../../lib/format';

export function AdminSettingsView() {
  const { cafeSettings, securitySettings, auditLogs, posSession, pushToast } = usePos();

  const [cafeName, setCafeName] = useState(cafeSettings.cafeName);
  const [logoUrl, setLogoUrl] = useState(cafeSettings.logoUrl);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  const actorName = posSession?.displayName || 'Admin';

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await uploadCafeImage(file, 'branding', 'cafe_logo');
      setLogoUrl(res.url);
      pushToast({ type: 'success', title: 'Logotip yuklandi' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Yuklab bo‘lmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await updateCafeBranding({
        cafeName,
        logoUrl,
        currency: cafeSettings.currency,
        actorName,
      });
      pushToast({
        type: 'success',
        title: 'Kafe sozlamalari saqlandi',
        message: 'Barcha qurilmalarda darhol yangilandi.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Saqlanmadi',
        message: err instanceof Error ? err.message : 'Xatolik.',
      });
    } finally {
      setSavingBrand(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPwd.length < 4) {
      setPwdError('Yangi parol kamida 4 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Yangi parollar bir-biriga mos kelmadi.');
      return;
    }

    setSavingPwd(true);
    try {
      const verifyRes = await verifyPasswordOnServer(
        currentPwd,
        securitySettings.adminPasswordHash,
        securitySettings.adminPasswordSalt,
        'admin_change'
      );
      if (!verifyRes.valid) {
        setPwdError(verifyRes.error || 'Joriy parol noto‘g‘ri.');
        return;
      }

      await setAdminPassword(newPwd, actorName);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      pushToast({ type: 'success', title: 'Admin paroli muvaffaqiyatli almashtirildi' });
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Parolni almashtirib bo‘lmadi.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-[#F5EFE6]">
          Sozlamalar va xavfsizlik
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Restoran nomi, logotipi, admin paroli va muhim amallar tarixi
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Branding Settings */}
        <form
          onSubmit={handleSaveBranding}
          className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-6 space-y-4"
        >
          <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
            Kafe nomi va logotipi
          </h3>

          <div className="flex items-center gap-4">
            <BrandMark logoUrl={logoUrl} cafeName={cafeName} size="lg" />
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-xs font-semibold cursor-pointer hover:border-[#C99A3B]">
                <Upload className="w-4 h-4 text-[#C99A3B]" />
                <span>{uploadingLogo ? 'Yuklanmoqda...' : 'Yangi logotip yuklash'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PNG yoki JPG formatidagi logotip bulutga yuklanadi.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Restoran / Kafe nomi
            </label>
            <input
              type="text"
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              required
              maxLength={80}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <button
            type="submit"
            disabled={savingBrand || uploadingLogo}
            className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{savingBrand ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}</span>
          </button>
        </form>

        {/* Password Change */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C99A3B]" />
            <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
              Admin parolini almashtirish
            </h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Joriy parol
            </label>
            <input
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Yangi parol
            </label>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Yangi parolni tasdiqlang
            </label>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] text-sm focus:outline-none focus:border-[#C99A3B]"
            />
          </div>

          {pwdError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{pwdError}</p>
          )}

          <button
            type="submit"
            disabled={savingPwd}
            className="px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {savingPwd ? 'Yangilanmoqda...' : 'Parolni yangilash'}
          </button>
        </form>
      </div>

      {/* Audit Log History */}
      <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DFD3] dark:border-[#1E3252] flex items-center gap-2">
          <History className="w-4 h-4 text-[#C99A3B]" />
          <h3 className="text-base font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
            Muhim amallar tarixi
          </h3>
        </div>
        {auditLogs.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">Hozircha yozuvlar yo‘q.</div>
        ) : (
          <div className="divide-y divide-[#E6DFD3]/70 dark:divide-[#1E3252] max-h-96 overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0B172A] dark:text-[#F5EFE6]">
                    {log.action} · <span className="text-[#C99A3B]">{log.actorName}</span> ({log.actorRole})
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">{log.details}</p>
                </div>
                <span className="font-mono-num text-slate-400 whitespace-nowrap">
                  {formatDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
