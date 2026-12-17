import React from 'react';
import { WifiOff, RefreshCw, CloudUpload } from 'lucide-react';
import { usePos } from '../context/PosContext';

export function OfflineBanner() {
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue } = usePos();

  if (isOnline && offlineQueue.length === 0) {
    return null;
  }

  return (
    <div
      role="status"
      className={`sticky top-0 z-40 px-4 py-2 text-xs font-medium border-b flex flex-wrap items-center justify-between gap-2 ${
        !isOnline
          ? 'bg-amber-600 text-white border-amber-700'
          : 'bg-[#0B172A] text-[#F5EFE6] border-[#1E3252]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {!isOnline ? (
          <>
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Internet aloqasi yo‘q — oflayn rejim faol. Menyu keshdan ishlamoqda
              {offlineQueue.length > 0
                ? ` · Navbatda ${offlineQueue.length} ta buyurtma kutmoqda (tasdiqlanmagan).`
                : '.'}
            </span>
          </>
        ) : (
          <>
            <CloudUpload className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span>
              Internet tiklandi · Navbatdagi {offlineQueue.length} ta buyurtma bulutga
              yuborilmoqda...
            </span>
          </>
        )}
      </div>

      {isOnline && offlineQueue.length > 0 && (
        <button
          type="button"
          onClick={syncOfflineQueue}
          disabled={syncingOffline}
          className="px-3 py-1 rounded-lg bg-[#C99A3B] text-[#0B172A] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
          <span>{syncingOffline ? 'Yuborilmoqda...' : 'Hozir yuborish'}</span>
        </button>
      )}
    </div>
  );
}
