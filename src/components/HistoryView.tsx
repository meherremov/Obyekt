import React, {useMemo, useState} from 'react';
import {Check, Copy, History, MapPin, RotateCcw, Search, Trash2} from 'lucide-react';
import {DispatchEntry} from '../types/patrol';
import {
  buildGoogleMapsUrl,
  formatClockTime,
  formatCoordinates,
  formatShiftReport,
  formatShortDate,
} from '../utils/dispatchHelpers';

interface HistoryViewProps {
  entries: DispatchEntry[];
  isAdmin: boolean;
  onReopen: (id: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  entries,
  isAdmin,
  onReopen,
  onDelete,
  onClearAll,
}) => {
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...entries].sort(
      (a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt),
    );
    if (!q) return sorted;
    return sorted.filter(
      (item) =>
        item.area.toLowerCase().includes(q) ||
        item.building.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q) ||
        item.dispatcher.toLowerCase().includes(q),
    );
  }, [entries, search]);

  const handleCopyReport = async () => {
    const report = formatShiftReport(filtered);
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Tamamlanmış ünvanlar ({entries.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Növbə ərzində yoxlanılmış bütün ünvanların saatlı arxivi.
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Hesabat kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>Növbə hesabatını kopyala</span>
                </>
              )}
            </button>

            {isAdmin && (!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400 whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" />
                <span>Tarixçəni təmizlə</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="min-h-[44px] rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                >
                  Hamısını sil
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  Ləğv et
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {entries.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tarixçədə ünvan, bina və ya qeyd axtar..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-[#131C2B] dark:text-slate-100"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center dark:border-slate-800 dark:bg-[#131C2B]/60">
          <History className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
            {entries.length === 0
              ? 'Tamamlanmış qeyd hələ yoxdur'
              : 'Axtarışa uyğun qeyd tapılmadı'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Aktiv qeydlərdə "Tamamlandı" etdiyiniz ünvanlar avtomatik buraya düşəcək.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#131C2B]">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                    {formatShortDate(item.createdAt)} · {formatClockTime(item.createdAt)}
                  </span>
                  {item.completedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                        Bitdi {formatClockTime(item.completedAt)}
                      </span>
                    </>
                  )}
                </div>
                <a
                  href={buildGoogleMapsUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Google Maps-da aç"
                  className="inline-flex items-start gap-1.5 font-display text-base font-bold text-slate-900 transition-colors hover:text-blue-700 hover:underline dark:text-slate-100 dark:hover:text-blue-400"
                >
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>{item.area}</span>
                </a>
                {(item.building || item.entranceOrCode) && (
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {[item.building, item.entranceOrCode].filter(Boolean).join(' · ')}
                  </p>
                )}
                {formatCoordinates(item.coordinates) && (
                  <p className="font-mono-tabular text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    GPS: {formatCoordinates(item.coordinates)}
                  </p>
                )}
                {item.note && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.note}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onReopen(item.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Yenidən aktiv et</span>
                  </button>
                )}

                <a
                  href={buildGoogleMapsUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Xəritədə bax"
                  title="Xəritədə bax"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </a>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Sil"
                    title="Sil"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
