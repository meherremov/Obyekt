import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Mic, MicOff, Search, X} from 'lucide-react';
import {
  DictationLang,
  DictationTarget,
  useVoiceDictation,
} from '../hooks/useVoiceDictation';
import {useCurrentLocation} from '../hooks/useCurrentLocation';
import {DispatchEntry, DispatchPriority, GeoCoordinates, SavedLocation} from '../types/patrol';
import {parseQuickRadioText} from '../utils/dispatchHelpers';
import {LocationCaptureField} from './LocationCaptureField';

export interface DispatchFormValues {
  area: string;
  building: string;
  entranceOrCode: string;
  note: string;
  dispatcher: string;
  objectCode?: string;
  ownerName?: string;
  phones?: string[];
  coordinates?: GeoCoordinates;
  priority: DispatchPriority;
  saveAsLocation: boolean;
}

interface DispatchFormFieldsProps {
  initialEntry?: DispatchEntry | null;
  recentAreas: string[];
  savedLocations: SavedLocation[];
  autoLocate?: boolean;
  onSubmit: (values: DispatchFormValues) => void;
  onCancel?: () => void;
  submitLabel?: string;
}

const LANG_OPTIONS: {value: DictationLang; label: string}[] = [
  {value: 'az-AZ', label: 'AZ'},
  {value: 'ru-RU', label: 'RU'},
  {value: 'tr-TR', label: 'TR'},
];

export const DispatchFormFields: React.FC<DispatchFormFieldsProps> = ({
  initialEntry,
  recentAreas,
  savedLocations,
  autoLocate = false,
  onSubmit,
  onCancel,
  submitLabel,
}) => {
  const [objectCode, setObjectCode] = useState(initialEntry?.objectCode ?? '');
  const [area, setArea] = useState(initialEntry?.area ?? '');
  const [building, setBuilding] = useState(initialEntry?.building ?? '');
  const [entranceOrCode, setEntranceOrCode] = useState(initialEntry?.entranceOrCode ?? '');
  const [note, setNote] = useState(initialEntry?.note ?? '');
  const [dispatcher, setDispatcher] = useState(initialEntry?.dispatcher ?? '');
  const [ownerName, setOwnerName] = useState(initialEntry?.ownerName ?? '');
  const [phones, setPhones] = useState<string[]>(initialEntry?.phones ?? []);
  const [priority, setPriority] = useState<DispatchPriority>(initialEntry?.priority ?? 'normal');
  const [saveAsLocation, setSaveAsLocation] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<DictationTarget>('area');
  const [quickQuery, setQuickQuery] = useState('');

  const noteBaseRef = useRef('');

  const {
    coords,
    setCoords,
    isLocating,
    error: locationError,
    setError: setLocationError,
    fetchCurrentLocation,
    clearLocation,
  } = useCurrentLocation(initialEntry?.coordinates ?? null);

  useEffect(() => {
    setObjectCode(initialEntry?.objectCode ?? '');
    setArea(initialEntry?.area ?? '');
    setBuilding(initialEntry?.building ?? '');
    setEntranceOrCode(initialEntry?.entranceOrCode ?? '');
    setNote(initialEntry?.note ?? '');
    setDispatcher(initialEntry?.dispatcher ?? '');
    setOwnerName(initialEntry?.ownerName ?? '');
    setPhones(initialEntry?.phones ?? []);
    setPriority(initialEntry?.priority ?? 'normal');
    setSaveAsLocation(false);
    setValidationError('');
    setLocationError(null);

    if (initialEntry) {
      setCoords(initialEntry.coordinates ?? null);
    } else {
      setCoords(null);
      if (autoLocate) {
        void fetchCurrentLocation();
      }
    }
  }, [initialEntry, autoLocate, fetchCurrentLocation, setCoords, setLocationError]);

  const {
    isSupported,
    isListening,
    activeTarget,
    interimText,
    errorMessage,
    lang,
    setLang,
    start,
    stop,
  } = useVoiceDictation(({target, text}) => {
    if (target === 'area') {
      const parsed = parseQuickRadioText(text);
      if (parsed.area) setArea(parsed.area);
      if (parsed.building) setBuilding(parsed.building);
      if (parsed.entranceOrCode) setEntranceOrCode(parsed.entranceOrCode);
      setValidationError('');
    } else if (target === 'note') {
      const base = noteBaseRef.current.trim();
      setNote(base ? `${base} ${text}` : text);
    }
  });

  const matchingSaved = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return savedLocations
      .filter(
        (loc) =>
          (loc.objectCode ?? '').toLowerCase().includes(q) ||
          loc.area.toLowerCase().includes(q) ||
          loc.building.toLowerCase().includes(q) ||
          (loc.ownerName ?? '').toLowerCase().includes(q) ||
          loc.note.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [quickQuery, savedLocations]);

  const handleToggleDictation = (target: DictationTarget) => {
    if (isListening && activeTarget === target) {
      stop();
      return;
    }
    setSelectedTarget(target);
    if (target === 'note') {
      noteBaseRef.current = note;
    }
    start(target);
  };

  const handleApplySaved = (loc: SavedLocation) => {
    setObjectCode(loc.objectCode ?? '');
    setArea(loc.area);
    setBuilding(loc.building);
    setEntranceOrCode(loc.entranceOrCode);
    setOwnerName(loc.ownerName ?? '');
    setPhones(loc.phones ?? []);
    if (loc.coordinates) {
      setCoords(loc.coordinates);
    }
    if (loc.note) {
      setNote(loc.note);
    }
    setQuickQuery('');
    setValidationError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening) {
      stop();
    }
    const resolvedArea =
      area.trim() ||
      (coords ? `Cari məkan (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})` : '');
    if (!resolvedArea) {
      setValidationError('Ərazi, küçə adını daxil edin və ya hazırkı məkanı götürün.');
      return;
    }
    onSubmit({
      objectCode: initialEntry?.objectCode || objectCode.trim() || undefined,
      area: resolvedArea,
      building: building.trim(),
      entranceOrCode: entranceOrCode.trim(),
      note: note.trim(),
      dispatcher: initialEntry?.dispatcher ?? '',
      ownerName: ownerName.trim() || undefined,
      phones: phones.length > 0 ? phones : undefined,
      coordinates: coords ?? undefined,
      priority: initialEntry?.priority ?? 'normal',
      saveAsLocation: !initialEntry,
    });
    if (!initialEntry) {
      setObjectCode('');
      setArea('');
      setBuilding('');
      setEntranceOrCode('');
      setNote('');
      setOwnerName('');
      setPhones([]);
      setPriority('normal');
      setSaveAsLocation(false);
      if (autoLocate) {
        void fetchCurrentLocation();
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Quick Search inside Saved Directory (109 objects) */}
      {!initialEntry && savedLocations.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <label
            htmlFor="quick-object-search"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            Bazadan obyekt № və ya ünvanla tap
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="quick-object-search"
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Məs: 699, Azadlıq 116, Samsung..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          {matchingSaved.length > 0 && (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-700 dark:bg-[#131C2B]">
              {matchingSaved.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => handleApplySaved(loc)}
                  className="flex w-full flex-col items-start px-3 py-2 text-left transition-colors hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {loc.objectCode ? `№ ${loc.objectCode} · ` : ''}
                    {loc.area}
                    {loc.building ? ` · ${loc.building}` : ''}
                  </span>
                  {(loc.note || loc.ownerName) && (
                    <span className="line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {[loc.ownerName, loc.note].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Voice Dictation Control Bar */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Səsli qeyd (mikrofon)
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isListening
                ? activeTarget === 'note'
                  ? 'Dinlənilir — qeydi və orientiri deyin...'
                  : 'Dinlənilir — ərazi, bina və mənzili deyin...'
                : isSupported
                  ? 'Ünvanı və ya qeydi səslə diktə edin'
                  : 'Bu brauzerdə SpeechRecognition dəstəklənmir'}
            </p>
          </div>

          {isSupported && (
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLang(opt.value)}
                  className={`min-h-[30px] rounded-md px-2 text-[11px] font-semibold transition-colors ${
                    lang === opt.value
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {isSupported && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSelectedTarget('area')}
                className={`min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedTarget === 'area'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#131C2B] dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Ərazi / Bina
              </button>
              <button
                type="button"
                onClick={() => setSelectedTarget('note')}
                className={`min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedTarget === 'note'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#131C2B] dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Qeyd / Orientir
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleToggleDictation(selectedTarget)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{isListening ? 'Dayandır' : 'Səslə yaz'}</span>
            </button>
          </div>
        )}

        {isListening && interimText && (
          <p className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            “{interimText}”
          </p>
        )}
      </div>

      {errorMessage && (
        <p role="alert" className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {errorMessage}
        </p>
      )}

      {/* Quick Pick Recent Areas */}
      {recentAreas.length > 0 && (
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Son ünvanlar
          </span>
          <div className="flex flex-wrap gap-1.5">
            {recentAreas.slice(0, 4).map((recent) => (
              <button
                key={recent}
                type="button"
                onClick={() => {
                  setArea(recent);
                  setValidationError('');
                }}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:text-blue-400"
              >
                {recent}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Area / Street with dedicated microphone trigger */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="dispatch-area"
            className="text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Ərazi / Küçə *
          </label>
          {isSupported && (
            <button
              type="button"
              onClick={() => handleToggleDictation('area')}
              aria-label={
                activeTarget === 'area'
                  ? 'Ərazi səsli yazını dayandır'
                  : 'Ərazi və binanı səslə yaz'
              }
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                activeTarget === 'area'
                  ? 'bg-red-600 text-white'
                  : 'text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60'
              }`}
            >
              {activeTarget === 'area' ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  <span>Dayandır</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" />
                  <span>Səslə diktə</span>
                </>
              )}
            </button>
          )}
        </div>
        <input
          id="dispatch-area"
          type="text"
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            if (validationError) setValidationError('');
          }}
          placeholder="Məs: Azadlıq prospekti 116"
          className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
        />
        {validationError && (
          <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
            {validationError}
          </p>
        )}
      </div>

      {/* Building & Entrance/Code */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="dispatch-building"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Bina / Mənzil
          </label>
          <input
            id="dispatch-building"
            type="text"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder="Məs: mənzil 120"
            className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="dispatch-code"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Blok / Mərtəbə / Kod
          </label>
          <input
            id="dispatch-code"
            type="text"
            value={entranceOrCode}
            onChange={(e) => setEntranceOrCode(e.target.value)}
            placeholder="Məs: 3-cü blok, 5-ci mərt."
            className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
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

      {/* Note with dedicated microphone trigger */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="dispatch-note"
            className="text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Qeyd / Orientir
          </label>
          {isSupported && (
            <button
              type="button"
              onClick={() => handleToggleDictation('note')}
              aria-label={
                activeTarget === 'note'
                  ? 'Qeyd səsli yazını dayandır'
                  : 'Qeydi səslə yaz'
              }
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                activeTarget === 'note'
                  ? 'bg-red-600 text-white'
                  : 'text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60'
              }`}
            >
              {activeTarget === 'note' ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  <span>Dayandır</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" />
                  <span>Səslə diktə</span>
                </>
              )}
            </button>
          )}
        </div>
        <textarea
          id="dispatch-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Məs: Samsung servis binası, 3-cü blok sağ qapı"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
        />
      </div>

      {!initialEntry && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Əlavə etdiyiniz ünvan avtomatik olaraq daimi obyekt və mənzillər siyahısına da saxlanılacaq.
        </p>
      )}

      {/* Submit */}
      <div className="flex items-center gap-2.5 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={() => {
              if (isListening) stop();
              onCancel();
            }}
            className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Ləğv et
          </button>
        )}
        <button
          type="submit"
          className="min-h-[48px] flex-1 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700"
        >
          {submitLabel ?? (initialEntry ? 'Yadda saxla' : 'Ünvanı qeyd et')}
        </button>
      </div>
    </form>
  );
};

export const DispatchForm = DispatchFormFields;

interface DispatchModalProps {
  isOpen: boolean;
  editingEntry: DispatchEntry | null;
  recentAreas: string[];
  savedLocations: SavedLocation[];
  onClose: () => void;
  onSubmit: (values: DispatchFormValues) => void;
}

export const DispatchModal: React.FC<DispatchModalProps> = ({
  isOpen,
  editingEntry,
  recentAreas,
  savedLocations,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispatch-modal-title"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-[#131C2B]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="dispatch-modal-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingEntry ? 'Ünvan qeydinə düzəliş' : 'Yeni ünvan qeydi'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <DispatchFormFields
          initialEntry={editingEntry}
          recentAreas={recentAreas}
          savedLocations={savedLocations}
          autoLocate={!editingEntry}
          onSubmit={onSubmit}
          onCancel={onClose}
        />
      </div>
    </div>
  );
};
