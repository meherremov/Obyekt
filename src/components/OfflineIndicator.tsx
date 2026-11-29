import React from 'react';
import {RefreshCw, ShieldCheck, WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  isOfflineReady?: boolean;
  needRefresh?: boolean;
  onApplyUpdate?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOfflineReady = false,
  needRefresh = false,
  onApplyUpdate,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && !needRefresh) return null;

  return (
    <div className="mb-4 space-y-2">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <div className="flex items-center gap-2.5">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>
              Oflayn rejim aktivdir — bütün ünvanlar və obyektlər bazası cihazda internet olmadan işləyir.
            </span>
          </div>
          {isOfflineReady && (
            <span className="hidden items-center gap-1 font-semibold text-emerald-800 sm:inline-flex dark:text-emerald-300 whitespace-nowrap shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Yaddaşda</span>
            </span>
          )}
        </div>
      )}

      {needRefresh && onApplyUpdate && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-950 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
        >
          <span>Tətbiqin yeni versiyası oflayn yaddaşa yüklənib.</span>
          <button
            type="button"
            onClick={onApplyUpdate}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Yenilə</span>
          </button>
        </div>
      )}
    </div>
  );
};
