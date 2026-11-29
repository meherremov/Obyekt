import React from 'react';
import {Loader2, LocateFixed, MapPin, X} from 'lucide-react';
import {GeoCoordinates} from '../types/patrol';
import {buildGoogleMapsUrl, formatCoordinates} from '../utils/dispatchHelpers';

interface LocationCaptureFieldProps {
  coords: GeoCoordinates | null;
  isLocating: boolean;
  error: string | null;
  onCapture: () => void;
  onClear: () => void;
}

export const LocationCaptureField: React.FC<LocationCaptureFieldProps> = ({
  coords,
  isLocating,
  error,
  onCapture,
  onClear,
}) => {
  const formatted = formatCoordinates(coords);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Hazırkı məkan (GPS)
          </p>
          {isLocating ? (
            <p className="mt-0.5 text-xs text-blue-700 dark:text-blue-400">
              Hazırkı məkan müəyyən edilir...
            </p>
          ) : formatted ? (
            <p className="mt-0.5 font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {formatted}
              {typeof coords?.accuracy === 'number' ? ` · ±${coords.accuracy} m` : ''}
            </p>
          ) : error ? (
            <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              {error}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Məkan əlavə edilməyib — əlavə edildikdə xəritə birbaşa bu nöqtəni açacaq
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCapture}
            disabled={isLocating}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            {isLocating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-blue-400" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            )}
            <span>{coords ? 'Yenilə' : 'Məkanı götür'}</span>
          </button>

          {coords && (
            <>
              <a
                href={buildGoogleMapsUrl({area: '', building: '', coordinates: coords})}
                target="_blank"
                rel="noopener noreferrer"
                title="Hazırkı məkana xəritədə bax"
                aria-label="Hazırkı məkana xəritədə bax"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white text-blue-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-slate-700"
              >
                <MapPin className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onClear}
                title="Məkan koordinatını sil"
                aria-label="Məkan koordinatını sil"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
