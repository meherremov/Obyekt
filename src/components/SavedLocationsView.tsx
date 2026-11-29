import React, {useMemo, useRef, useState} from 'react';
import {
  Building2,
  Download,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {SavedLocation} from '../types/patrol';
import {useCurrentLocation} from '../hooks/useCurrentLocation';
import {buildGoogleMapsUrl, formatCoordinates} from '../utils/dispatchHelpers';
import {LocationCaptureField} from './LocationCaptureField';

interface SavedLocationsViewProps {
  locations: SavedLocation[];
  isAdmin: boolean;
  onAddLocation: (loc: Omit<SavedLocation, 'id' | 'usageCount' | 'lastUsedAt'>) => void;
  onUpdateLocation: (
    id: string,
    loc: Omit<SavedLocation, 'id' | 'usageCount' | 'lastUsedAt'>,
  ) => void;
  onDeleteLocation: (id: string) => void;
  onDispatchLocation: (loc: SavedLocation) => void;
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
  onAddLocation,
  onUpdateLocation,
  onDeleteLocation,
  onDispatchLocation,
  onExportBackup,
  onImportBackup,
}) => {
  const [search, setSearch] = useState('');
  const [selectedStreet, setSelectedStreet] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [streetGroup, setStreetGroup] = useState('');
  const [objectCode, setObjectCode] = useState('');
  const [area, setArea] = useState('');
  const [building, setBuilding] = useState('');
  const [entranceOrCode, setEntranceOrCode] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const {
    coords,
    setCoords,
    isLocating,
    error: locationError,
    setError: setLocationError,
    fetchCurrentLocation,
    clearLocation,
  } = useCurrentLocation();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const streetGroups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const loc of locations) {
      const group = loc.streetGroup || 'Digər';
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [locations]);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = locations.filter((loc) => {
      if (selectedStreet !== 'all') {
        const group = loc.streetGroup || 'Digər';
        if (group !== selectedStreet) return false;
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

    return [...filtered].sort((a, b) => b.usageCount - a.usageCount);
  }, [locations, search, selectedStreet]);

  const resetForm = () => {
    setEditingId(null);
    setStreetGroup('');
    setObjectCode('');
    setArea('');
    setBuilding('');
    setEntranceOrCode('');
    setOwnerName('');
    setPhoneInput('');
    setNote('');
    setError('');
    clearLocation();
    setShowForm(false);
  };

  const handleOpenAdd = () => {
    if (showForm && !editingId) {
      resetForm();
      return;
    }
    setEditingId(null);
    setStreetGroup('');
    setObjectCode('');
    setArea('');
    setBuilding('');
    setEntranceOrCode('');
    setOwnerName('');
    setPhoneInput('');
    setNote('');
    setError('');
    clearLocation();
    setShowForm(true);
    void fetchCurrentLocation();
  };

  const handleOpenEdit = (loc: SavedLocation) => {
    setEditingId(loc.id);
    setStreetGroup(loc.streetGroup ?? '');
    setObjectCode(loc.objectCode ?? '');
    setArea(loc.area);
    setBuilding(loc.building);
    setEntranceOrCode(loc.entranceOrCode);
    setOwnerName(loc.ownerName ?? '');
    setPhoneInput((loc.phones ?? []).join(', '));
    setNote(loc.note);
    setError('');
    setLocationError(null);
    setCoords(loc.coordinates ?? null);
    setShowForm(true);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedArea =
      area.trim() ||
      (coords ? `Cari məkan (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})` : '');

    if (!resolvedArea) {
      setError('Küçə / ünvan daxil edin və ya hazırkı məkanı götürün.');
      return;
    }
    const phones = phoneInput
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const code = objectCode.trim();
    const label = code ? `№ ${code} · ${resolvedArea}` : resolvedArea;

    const payload: Omit<SavedLocation, 'id' | 'usageCount' | 'lastUsedAt'> = {
      label,
      streetGroup: streetGroup.trim() || 'Əlavə edilmiş',
      objectCode: code || undefined,
      area: resolvedArea,
      building: building.trim(),
      entranceOrCode: entranceOrCode.trim(),
      ownerName: ownerName.trim() || undefined,
      phones,
      coordinates: coords ?? undefined,
      note: note.trim(),
    };

    if (editingId) {
      onUpdateLocation(editingId, payload);
    } else {
      onAddLocation(payload);
    }
    resetForm();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
    e.target.value = '';
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Obyektlər bazası ({locations.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Obyekt №, küçə, mənzil, ad və ya orientirə görə axtarın, redaktə edin və ya qeydlərə əlavə edin.'
              : 'Obyekt №, küçə, mənzil, ad və ya orientirə görə axtarın (yalnız baxış rejimi).'}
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
                onClick={handleOpenAdd}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                {showForm && !editingId ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                <span>{showForm && !editingId ? 'Bağla' : 'Yeni obyekt'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {isAdmin && showForm && (
        <form
          onSubmit={handleSave}
          className="space-y-3 rounded-2xl border border-blue-200 bg-white p-4 sm:p-5 dark:border-blue-900/60 dark:bg-[#131C2B]"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {editingId ? 'Obyektə düzəliş et' : 'Yeni obyekt əlavə et'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Formanı bağla"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loc-code-num"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Obyekt №
              </label>
              <input
                id="loc-code-num"
                type="text"
                value={objectCode}
                onChange={(e) => setObjectCode(e.target.value)}
                placeholder="Məs: 699"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="loc-group"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Küçə qrupu / Bölmə
              </label>
              <input
                id="loc-group"
                type="text"
                value={streetGroup}
                onChange={(e) => setStreetGroup(e.target.value)}
                placeholder="Məs: Azadlıq pr."
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="loc-area"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Küçə / Ünvan *
              </label>
              <input
                id="loc-area"
                type="text"
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Məs: Azadlıq prospekti 116"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="loc-building"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Mənzil / Bina
              </label>
              <input
                id="loc-building"
                type="text"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder="Məs: mənzil 120"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="loc-entrance"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Blok / Mərtəbə / Qapı
              </label>
              <input
                id="loc-entrance"
                type="text"
                value={entranceOrCode}
                onChange={(e) => setEntranceOrCode(e.target.value)}
                placeholder="Məs: 3-cü blok, 5-ci mərtəbə, sol qapı"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="loc-owner"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Sahib / Ad soyad
              </label>
              <input
                id="loc-owner"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Məs: Vəkilova Rəna"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loc-phones"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Telefon nömrələri (vergüllə ayırın)
              </label>
              <input
                id="loc-phones"
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Məs: 050-588-47-66, 055-265-09-90"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="loc-note"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Orientir / Qeyd
              </label>
              <input
                id="loc-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Məs: Samsung servis binası"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <LocationCaptureField
            coords={coords}
            isLocating={isLocating}
            error={locationError}
            onCapture={() => void fetchCurrentLocation()}
            onClear={clearLocation}
          />

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              {editingId ? 'Dəyişiklikləri saxla' : 'Obyekti yadda saxla'}
            </button>
          </div>
        </form>
      )}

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
            placeholder="Obyekt № (məs: 699), küçə, ad, telefon və ya orientir axtar..."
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
          {filteredLocations.map((loc) => (
            <article
              key={loc.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131C2B]"
            >
              <div className="space-y-1.5">
                {/* Unboxed metadata header */}
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    {loc.objectCode && (
                      <span className="font-mono-tabular font-bold text-blue-700 dark:text-blue-400">
                        Obyekt № {loc.objectCode}
                      </span>
                    )}
                    {loc.objectCode && loc.streetGroup && <span aria-hidden="true">·</span>}
                    {loc.streetGroup && <span>{loc.streetGroup}</span>}
                  </div>
                  {loc.usageCount > 0 && (
                    <span className="font-mono-tabular text-xs whitespace-nowrap shrink-0">
                      {loc.usageCount} dəfə
                    </span>
                  )}
                </div>

                {/* Primary address & apartment (Clickable Google Maps Link) */}
                <h3>
                  <a
                    href={buildGoogleMapsUrl({
                      area: loc.area,
                      building: loc.building,
                      coordinates: loc.coordinates,
                    })}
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
                </h3>

                {formatCoordinates(loc.coordinates) && (
                  <p className="font-mono-tabular text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    GPS: {formatCoordinates(loc.coordinates)}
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
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onDispatchLocation(loc)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5 shrink-0" />
                    <span>Qeydlərə əlavə et</span>
                  </button>
                )}

                <a
                  href={buildGoogleMapsUrl({
                    area: loc.area,
                    building: loc.building,
                    coordinates: loc.coordinates,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Xəritədə bax"
                  title="Xəritədə bax"
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${
                    isAdmin ? 'min-w-[44px]' : 'flex-1'
                  }`}
                >
                  <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  {!isAdmin && <span>Xəritədə aç</span>}
                </a>

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(loc)}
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
          ))}
        </div>
      )}
    </section>
  );
};
