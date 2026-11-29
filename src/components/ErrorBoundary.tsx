import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Gözlənilməz xəta baş verdi.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  clearCacheAndReload = async () => {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window && caches.keys) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.replace(`${window.location.pathname}?v=${Date.now()}`);
  };

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Tətbiqdə xəta baş verdi. Zəhmət olmasa səhifəni yeniləyin.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Bu əməliyyat üçün admin icazəsi tələb olunur (sabirismayil01@gmail.com).';
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F6F8] p-6 text-slate-900 dark:bg-[#0B111B] dark:text-slate-100">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#131C2B]">
            <AlertTriangle className="mx-auto h-10 w-10 text-red-600 dark:text-red-400" />
            <h1 className="font-display text-lg font-bold">Əməliyyat dayandırıldı</h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {friendlyMessage}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Yenidən yüklə</span>
              </button>
              <button
                type="button"
                onClick={() => void this.clearCacheAndReload()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span>Keşi təmizlə və yenilə</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
