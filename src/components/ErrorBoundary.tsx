import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Noma’lum tizim xatoligi.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Tizim bilan bog‘lanishda kutilmagan xatolik yuz berdi.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Ushbu amal uchun ruxsat yetarli emas yoki ma’lumotlar bazasi qoidalari rad etdi.';
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Kunlik bulutli ma’lumotlar bazasi limiti tugadi. Ertangi kundan yangilanadi.';
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] dark:bg-[#070F1D] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2E] border border-[#E6DFD3] dark:border-[#1E3252] rounded-2xl p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0B172A] dark:text-[#F5EFE6] mb-2">
              Xatolik yuz berdi
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B172A] dark:bg-[#C99A3B] text-white dark:text-[#0B172A] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <RotateCcw className="w-4 h-4" />
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
