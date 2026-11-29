import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Pin,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import {DispatchEntry, DispatchStatus} from '../types/patrol';
import {
  buildGoogleMapsUrl,
  formatClockTime,
  formatCoordinates,
  formatElapsedLabel,
  getNextStatusAction,
  getStatusLabel,
  speakDispatchAddress,
} from '../utils/dispatchHelpers';

interface DispatchCardProps {
  entry: DispatchEntry;
  now: number;
  isPrimary?: boolean;
  isAdmin: boolean;
  onStatusChange: (id: string, nextStatus: DispatchStatus) => void;
  onTogglePin: (id: string) => void;
  onEdit: (entry: DispatchEntry) => void;
  onDelete: (id: string) => void;
}

export const DispatchCard: React.FC<DispatchCardProps> = ({
  entry,
  now,
  isPrimary = false,
  isAdmin,
  onStatusChange,
  onTogglePin,
  onEdit,
  onDelete,
}) => {
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const nextAction = getNextStatusAction(entry.status);
  const statusLabel = getStatusLabel(entry.status);
  const mapsUrl = buildGoogleMapsUrl(entry);

  const statusTone =
    entry.status === 'arrived'
      ? 'text-emerald-700 dark:text-emerald-400'
      : entry.status === 'en_route'
        ? 'text-blue-700 dark:text-blue-400'
        : 'text-amber-700 dark:text-amber-400';

  const StatusIcon =
    entry.status === 'arrived'
      ? CheckCircle2
      : entry.status === 'en_route'
        ? Navigation
        : Clock;

  const formattedCoords = formatCoordinates(entry.coordinates);

  const handleCopyAddress = async () => {
    const lines = [
      entry.objectCode ? `Obyekt № ${entry.objectCode}` : '',
      [entry.area, entry.building].filter(Boolean).join(', '),
      entry.entranceOrCode,
      formattedCoords ? `GPS: ${formattedCoords}` : '',
      entry.note,
      entry.ownerName ? `Sahib: ${entry.ownerName}` : '',
      entry.phones && entry.phones.length > 0 ? `Tel: ${entry.phones.join(', ')}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const isUrgent = entry.priority === 'urgent';

  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        isUrgent
          ? 'border-red-500/75 bg-red-50/35 ring-1 ring-red-500/20 shadow-sm dark:border-red-500/65 dark:bg-red-950/20 dark:ring-red-500/20'
          : isPrimary
            ? 'border-blue-600/50 bg-white shadow-sm dark:border-blue-500/50 dark:bg-[#131C2B]'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131C2B]'
      }`}
    >
      {/* Top unboxed metadata row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          {entry.objectCode && (
            <>
              <span className="font-mono-tabular font-bold text-blue-700 dark:text-blue-400">
                № {entry.objectCode}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-mono-tabular text-slate-900 dark:text-slate-100">
            {formatClockTime(entry.createdAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatElapsedLabel(entry.createdAt, now)}</span>
          <span aria-hidden="true">·</span>
          <span className={`inline-flex items-center gap-1 font-semibold ${statusTone}`}>
            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{statusLabel}</span>
          </span>
          {entry.priority === 'urgent' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Önəmli</span>
              </span>
            </>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onTogglePin(entry.id)}
            aria-label={entry.pinned ? 'Bərkidilməni ləğv et' : 'Yuxarıda saxla'}
            title={entry.pinned ? 'Yuxarıdan çıxar' : 'Yuxarıda saxla'}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
              entry.pinned
                ? 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Pin className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary Address & Building Display (Clickable Google Maps Link) */}
      <div className="mt-2.5 space-y-1">
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Google Maps-da aç"
          className="group inline-flex items-start gap-1.5 font-display text-lg font-bold leading-snug text-slate-900 transition-colors hover:text-blue-700 hover:underline sm:text-xl dark:text-slate-50 dark:hover:text-blue-400"
        >
          <MapPin className="mt-1 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <span>
            {entry.area}
            {entry.building ? ` · ${entry.building}` : ''}
          </span>
        </a>
        {entry.entranceOrCode && (
          <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
            {entry.entranceOrCode}
          </p>
        )}
        {formattedCoords && (
          <p className="font-mono-tabular text-xs font-medium text-emerald-700 dark:text-emerald-400">
            GPS: {formattedCoords}
          </p>
        )}
      </div>

      {/* Progression timestamps (unboxed tabular) */}
      {(entry.enRouteAt || entry.arrivedAt) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
          {entry.enRouteAt && <span>Yola çıxdı: {formatClockTime(entry.enRouteAt)}</span>}
          {entry.arrivedAt && <span>Çatdı: {formatClockTime(entry.arrivedAt)}</span>}
        </div>
      )}

      {/* Note, Owner, Phones & Dispatcher */}
      {(entry.note ||
        entry.dispatcher ||
        entry.ownerName ||
        (entry.phones && entry.phones.length > 0)) && (
        <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-sm text-slate-600 dark:border-slate-800/80 dark:text-slate-300">
          {entry.note && <p className="leading-relaxed">{entry.note}</p>}
          {entry.ownerName && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{entry.ownerName}</span>
            </p>
          )}
          {entry.phones && entry.phones.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {entry.phones.map((phone, idx) => (
                <a
                  key={`${entry.id}-phone-${idx}`}
                  href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex min-h-[36px] items-center gap-1 font-mono-tabular text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>{phone}</span>
                </a>
              ))}
            </div>
          )}
          {entry.dispatcher && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Qeydi verən: {entry.dispatcher}
            </p>
          )}
        </div>
      )}

      {/* Action Controls - Ergonomic >=44px targets */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
        {isAdmin ? (
          nextAction ? (
            <button
              type="button"
              onClick={() => onStatusChange(entry.id, nextAction.next)}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 whitespace-nowrap shrink-0 sm:flex-initial ${
                entry.status === 'arrived'
                  ? 'bg-emerald-700 hover:bg-emerald-800 focus-visible:outline-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-700'
                  : 'bg-blue-700 hover:bg-blue-800 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700'
              }`}
            >
              <span>{nextAction.label}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          ) : (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Tamamlandı
            </span>
          )
        ) : (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Yalnız baxış
          </span>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Xəritə</span>
          </a>

          <button
            type="button"
            onClick={handleCopyAddress}
            aria-label="Ünvanı kopyala"
            title="Ünvanı kopyala"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => speakDispatchAddress(entry)}
            aria-label="Ünvanı səsləndir"
            title="Ünvanı səsləndir"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Volume2 className="h-4 w-4" />
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onEdit(entry)}
                aria-label="Düzəliş et"
                title="Düzəliş et"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Pencil className="h-4 w-4" />
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Sil"
                  title="Sil"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(entry.id);
                      setConfirmDelete(false);
                    }}
                    className="min-h-[44px] rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                  >
                    Sil
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                  >
                    Xeyr
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
};
