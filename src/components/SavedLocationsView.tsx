import React, {useMemo, useRef, useState} from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import {SavedLocation} from '../types/patrol';
import {
  buildGoogleMapsUrl,
  formatCoordinates,
  speakDispatchAddress,
} from '../utils/dispatchHelpers';

interface SavedLocationsViewProps {
  locations: SavedLocation[];
  isAdmin: boolean;
  onOpenAdd: () => void;
  onOpenEdit: (loc: SavedLocation) => void;
  onDeleteLocation: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

function toTelHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits}`;
}

export const SavedLocationsView: React.FC<SavedLocationsViewProps> = ({
  locations,
  isAdmin,
  onOpenAdd,
  onOpenEdit,
  onDeleteLocation,
  onExportBackup,
  onImportBackup,
}) => {
  const [search, setSearch] = useState('');
  const [selectedStreet, setSelectedStreet] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const streetGroups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const loc of locations) {
      const group = loc.streetGroup?.trim();
      if (group && group !== 'Əlavə edilmiş') {
        counts.set(group, (counts.get(group) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries());
  }, [locations]);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = locations.filter((loc) => {
      if (selectedStreet !== 'all') {
        if (loc.streetGroup?.trim() !== selectedStreet) return false;
      }
      if (!q) return true;
      const phonesStr = (loc.phones ?? []).join(' ').toLowerCase();
      return (
        (loc.objectCode ?? '').toLowerCase().includes(q) ||
        loc.label.toLowerCase().includes(q) ||
        loc.area.toLowerCase().includes(q) ||
        loc.building.toLowerCase().includes(q) ||
        loc.entranceOrCode.toLowerCase().includes(q) ||
        (loc.ownerName ?? '').toLowerCase().includes(q) ||
        phonesStr.includes(q) ||
        loc.note.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const lastDiff = (b.lastUsedAt || 0) - (a.lastUsedAt || 0);
      if (lastDiff !== 0) return lastDiff;
      return b.usageCount - a.usageCount;
    });
  }, [locations, search, selectedStreet]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
    e.target.value = '';
  };

  const handleCopyLocation = async (loc: SavedLocation) => {
    const coordsText = formatCoordinates(loc.coordinates);
    const lines = [
      loc.objectCode ? `Obyekt № ${loc.objectCode}` : '',
      [loc.area, loc.building].filter(Boolean).join(', '),
      loc.entranceOrCode,
      coordsText ? `GPS: ${coordsText}` : '',
      loc.note,
      loc.ownerName ? `Sahib: ${loc.ownerName}` : '',
      loc.phones && loc.phones.length > 0 ? `Tel: ${loc.phones.join(', ')}` : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(loc.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === loc.id ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Obyektlər və mənzillər ({locations.length})
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Ərazi, obyekt, mənzil, ad və ya orientirə görə axtarın, əlavə edin və ya redaktə edin.'
              : 'Ərazi, obyekt, mənzil, ad və ya orientirə görə axtarın (yalnız baxış rejimi).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            title="Oflayn ehtiyat nüsxəni yüklə"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Nüsxə</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Ehtiyat nüsxədən bərpa et"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Bərpa</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={onOpenAdd}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap shrink-0 lg:hidden"
              >
                <Plus className="h-4 w-4" />
                <span>Yeni ünvan</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Street Group Filter Tabs */}
      {streetGroups.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedStreet('all')}
            className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedStreet === 'all'
                ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#131C2B] dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Hamısı ({locations.length})
          </button>
          {streetGroups.map(([group, count]) => (
            <button
              key={group}
              type="button"
              onClick={() => setSelectedStreet(group)}
              className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedStreet === group
                  ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#131C2B] dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {group} ({count})
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      {locations.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Küçə, mənzil, ad, telefon və ya orientir axtar..."
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-[#131C2B] dark:text-slate-100"
          />
        </div>
      )}

      {/* List */}
      {filteredLocations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center dark:border-slate-800 dark:bg-[#131C2B]/60">
          <Building2 className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
            {locations.length === 0
              ? 'Hələ yadda saxlanmış obyekt yoxdur'
              : 'Axtarışa uyğun obyekt tapılmadı'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Başqa küçə seçin və ya axtarış sözünü dəyişin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filteredLocations.map((loc) => {
            const mapsUrl = buildGoogleMapsUrl({
              area: loc.area,
              building: loc.building,
              coordinates: loc.coordinates,
            });
            const formattedCoords = formatCoordinates(loc.coordinates);

            return (
              <article
                key={loc.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131C2B]"
              >
                <div className="space-y-1.5">
                  {/* Unboxed metadata header */}
                  {(loc.objectCode ||
                    (loc.streetGroup && loc.streetGroup !== 'Əlavə edilmiş')) && (
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2">
                        {loc.objectCode && (
                          <span className="font-mono-tabular font-bold text-blue-700 dark:text-blue-400">
                            № {loc.objectCode}
                          </span>
                        )}
                        {loc.objectCode &&
                          loc.streetGroup &&
                          loc.streetGroup !== 'Əlavə edilmiş' && <span aria-hidden="true">·</span>}
                        {loc.streetGroup && loc.streetGroup !== 'Əlavə edilmiş' && (
                          <span>{loc.streetGroup}</span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Primary address & apartment (Clickable Google Maps Link) */}
                  <h2>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Google Maps-da aç"
                      className="inline-flex items-start gap-1.5 font-display text-base font-bold text-slate-900 transition-colors hover:text-blue-700 hover:underline dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      <MapPin className="mt-1 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span>
                        {loc.area}
                        {loc.building ? ` · ${loc.building}` : ''}
                      </span>
                    </a>
                  </h2>

                  {formattedCoords && (
                    <p className="font-mono-tabular text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      GPS: {formattedCoords}
                    </p>
                  )}

                  {loc.entranceOrCode && (
                    <p className="text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-300">
                      {loc.entranceOrCode}
                    </p>
                  )}

                  {loc.note && (
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {loc.note}
                    </p>
                  )}

                  {/* Owner & clickable phone numbers */}
                  {(loc.ownerName || (loc.phones && loc.phones.length > 0)) && (
                    <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 dark:border-slate-800/80">
                      {loc.ownerName && (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{loc.ownerName}</span>
                        </p>
                      )}
                      {loc.phones && loc.phones.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          {loc.phones.map((phone, idx) => (
                            <a
                              key={`${loc.id}-phone-${idx}`}
                              href={toTelHref(phone)}
                              className="inline-flex min-h-[32px] items-center gap-1 font-mono-tabular text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                            >
                              <Phone className="h-3 w-3 shrink-0" />
                              <span>{phone}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Xəritədə bax"
                    title="Xəritədə bax"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Xəritədə aç</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleCopyLocation(loc)}
                    aria-label="Ünvanı kopyala"
                    title="Ünvanı kopyala"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {copiedId === loc.id ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      speakDispatchAddress({
                        id: loc.id,
                        area: loc.area,
                        building: loc.building,
                        entranceOrCode: loc.entranceOrCode,
                        note: loc.note,
                        dispatcher: '',
                        priority: 'normal',
                        status: 'pending',
                        createdAt: loc.lastUsedAt || 0,
                      })
                    }
                    aria-label="Ünvanı səsləndir"
                    title="Ünvanı səsləndir"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenEdit(loc)}
                        aria-label="Obyektə düzəliş et"
                        title="Obyektə düzəliş et"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      {confirmDeleteId !== loc.id ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(loc.id)}
                          aria-label="Obyekti sil"
                          title="Obyekti sil"
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteLocation(loc.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[44px] rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            Sil
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                          >
                            Xeyr
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
