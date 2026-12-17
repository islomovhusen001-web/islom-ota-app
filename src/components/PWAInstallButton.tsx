import React from 'react';
import { Download, Share, PlusSquare, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'compact';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstalled, isIOS, guideOpen, setGuideOpen, triggerInstall } = usePWAInstall();

  if (isInstalled) return null;

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full py-2.5 px-3.5 rounded-xl bg-[#C99A3B]/15 hover:bg-[#C99A3B]/25 border border-[#C99A3B]/40 text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap'
      : variant === 'compact'
        ? 'min-h-[40px] px-3 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity whitespace-nowrap shrink-0'
        : 'px-3.5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={triggerInstall} className={buttonClasses}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Ilovani o‘rnatish</span>
      </button>

      {guideOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-[#D4AF37] dark:text-[#0B172A] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0B172A] dark:text-[#F5EFE6]">
                    ISLOM OTA ilovasini o‘rnatish
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tezkor ishga tushirish va oflayn ishlash uchun
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-200 bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4">
                <p className="font-semibold text-[#0B172A] dark:text-white">
                  iPhone / iPad (Safari) uchun qo‘llanma:
                </p>
                <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                  <Share className="w-4 h-4 text-[#C99A3B] shrink-0 mt-0.5" />
                  <span>
                    1. Brauzerning pastki yoki yuqori panelidagi <strong>Ulashish</strong> (Share)
                    tugmasini bosing.
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                  <PlusSquare className="w-4 h-4 text-[#C99A3B] shrink-0 mt-0.5" />
                  <span>
                    2. Ochilgan menyudan <strong>«Bosh ekranga qo‘shish»</strong> (Add to Home Screen)
                    bandini tanlang va tasdiqlang.
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200 bg-[#FAF7F2] dark:bg-[#070F1D] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-4">
                <p className="font-semibold text-sm text-[#0B172A] dark:text-white">
                  Android va kompyuter brauzerlarida o‘rnatish:
                </p>
                <p>
                  1. Brauzerning o‘ng yuqori qismidagi menyu belgisini (<strong>⋮</strong>) yoki
                  manzil satridagi o‘rnatish belgisini bosing.
                </p>
                <p>
                  2. <strong>«Ilovani o‘rnatish»</strong> (Install app) yoki{' '}
                  <strong>«Bosh ekranga qo‘shish»</strong> tugmasini tanlang.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold cursor-pointer"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
}
