import React from 'react';
import { WifiOff } from 'lucide-react';
import { usePos } from '../context/PosContext';

export function OfflineBanner() {
  const { isOnline } = usePos();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      className="sticky top-0 z-40 px-4 py-2 text-xs font-medium border-b bg-[#0B172A] text-[#F5EFE6] border-[#1E3252] flex items-center gap-2"
    >
      <WifiOff className="w-4 h-4 text-[#D4AF37] shrink-0" />
      <span>
        Internet aloqasi yo‘q — tizim avtonom (oflayn) rejimda lokal xotira orqali to‘liq ishlamoqda.
      </span>
    </div>
  );
}
