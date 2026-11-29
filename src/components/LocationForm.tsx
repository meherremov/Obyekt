import React, {useEffect, useRef, useState} from 'react';
import {Mic, MicOff, X} from 'lucide-react';
import {useCurrentLocation} from '../hooks/useCurrentLocation';
import {
  DictationLang,
  DictationTarget,
  useVoiceDictation,
} from '../hooks/useVoiceDictation';
import {GeoCoordinates, SavedLocation} from '../types/patrol';
import {parseQuickRadioText} from '../utils/dispatchHelpers';
import {LocationCaptureField} from './LocationCaptureField';

export interface LocationFormValues {
  streetGroup?: string;
  area: string;
  building: string;
  entranceOrCode: string;
  ownerName?: string;
  phones?: string[];
  coordinates?: GeoCoordinates;
  note: string;
}

interface LocationFormFieldsProps {
  initialLocation?: SavedLocation | null;
  recentAreas: string[];
  autoLocate?: boolean;
  onSubmit: (values: LocationFormValues) => void;
  onCancel?: () => void;
  submitLabel?: string;
}

const LANG_OPTIONS: {value: DictationLang; label: string}[] = [
  {value: 'az-AZ', label: 'AZ'},
  {value: 'ru-RU', label: 'RU'},
  {value: 'tr-TR', label: 'TR'},
];

export const LocationFormFields: React.FC<LocationFormFieldsProps> = ({
  initialLocation,
  recentAreas,
  autoLocate = false,
  onSubmit,
  onCancel,
  submitLabel,
}) => {
  const [streetGroup, setStreetGroup] = useState(
    initialLocation?.streetGroup && initialLocation.streetGroup !== 'Əlavə edilmiş'
      ? initialLocation.streetGroup
      : '',
  );
  const [area, setArea] = useState(initialLocation?.area ?? '');
  const [building, setBuilding] = useState(initialLocation?.building ?? '');
  const [entranceOrCode, setEntranceOrCode] = useState(initialLocation?.entranceOrCode ?? '');
  const [ownerName, setOwnerName] = useState(initialLocation?.ownerName ?? '');
  const [phoneInput, setPhoneInput] = useState((initialLocation?.phones ?? []).join(', '));
  const [note, setNote] = useState(initialLocation?.note ?? '');
  const [validationError, setValidationError] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<DictationTarget>('area');

  const noteBaseRef = useRef('');

  const {
    coords,
    setCoords,
    isLocating,
    error: locationError,
    setError: setLocationError,
    fetchCurrentLocation,
    clearLocation,
  } = useCurrentLocation(initialLocation?.coordinates ?? null);

  useEffect(() => {
    setStreetGroup(
      initialLocation?.streetGroup && initialLocation.streetGroup !== 'Əlavə edilmiş'
        ? initialLocation.streetGroup
        : '',
    );
    setArea(initialLocation?.area ?? '');
    setBuilding(initialLocation?.building ?? '');
    setEntranceOrCode(initialLocation?.entranceOrCode ?? '');
    setOwnerName(initialLocation?.ownerName ?? '');
    setPhoneInput((initialLocation?.phones ?? []).join(', '));
    setNote(initialLocation?.note ?? '');
    setValidationError('');
    setLocationError(null);

    if (initialLocation) {
      setCoords(initialLocation.coordinates ?? null);
    } else {
      setCoords(null);
      if (autoLocate) {
        void fetchCurrentLocation();
      }
    }
  }, [initialLocation, autoLocate, fetchCurrentLocation, setCoords, setLocationError]);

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

    const phones = phoneInput
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    onSubmit({
      streetGroup: streetGroup.trim() || undefined,
      area: resolvedArea,
      building: building.trim(),
      entranceOrCode: entranceOrCode.trim(),
      ownerName: ownerName.trim() || undefined,
      phones: phones.length > 0 ? phones : undefined,
      coordinates: coords ?? undefined,
      note: note.trim(),
    });

    if (!initialLocation) {
      setStreetGroup('');
      setArea('');
      setBuilding('');
      setEntranceOrCode('');
      setOwnerName('');
      setPhoneInput('');
      setNote('');
      if (autoLocate) {
        void fetchCurrentLocation();
      } else {
        clearLocation();
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Voice Dictation Control Bar */}
      {isSupported && (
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
                  : 'Ünvanı və ya qeydi səslə diktə edin'}
              </p>
            </div>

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
          </div>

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

          {isListening && interimText && (
            <p className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
              “{interimText}”
            </p>
          )}
        </div>
      )}

      {errorMessage && (
        <p role="alert" className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {errorMessage}
        </p>
      )}

      {/* Quick Pick Recent Areas */}
      {recentAreas.length > 0 && !initialLocation && (
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Son əlavə edilən ərazilər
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

      {/* Area / Street */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="location-area"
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
          id="location-area"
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
            htmlFor="location-building"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Bina / Mənzil
          </label>
          <input
            id="location-building"
            type="text"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder="Məs: mənzil 120"
            className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="location-code"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Blok / Mərtəbə / Kod
          </label>
          <input
            id="location-code"
            type="text"
            value={entranceOrCode}
            onChange={(e) => setEntranceOrCode(e.target.value)}
            placeholder="Məs: 3-cü blok, 5-ci mərt."
            className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
          />
        </div>
      </div>

      {/* Automatic / Manual GPS Location Capture */}
      <LocationCaptureField
        coords={coords}
        isLocating={isLocating}
        error={locationError}
        onCapture={() => void fetchCurrentLocation()}
        onClear={clearLocation}
      />

      {/* Owner & Phones & Street Group */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="location-owner"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Sahib / Ad soyad
          </label>
          <input
            id="location-owner"
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="Məs: Vəkilova Rəna"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="location-phones"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Telefon (vergüllə)
          </label>
          <input
            id="location-phones"
            type="text"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="Məs: 050-588-47-66"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="location-group"
          className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          Küçə qrupu / Bölmə
        </label>
        <input
          id="location-group"
          type="text"
          value={streetGroup}
          onChange={(e) => setStreetGroup(e.target.value)}
          placeholder="Məs: Azadlıq pr. (istəyə bağlı)"
          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
      </div>

      {/* Note */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="location-note"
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
          id="location-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Məs: Samsung servis binası, 3-cü blok sağ qapı"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
        />
      </div>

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
          {submitLabel ?? (initialLocation ? 'Dəyişiklikləri saxla' : 'Ünvanı yadda saxla')}
        </button>
      </div>
    </form>
  );
};

interface LocationModalProps {
  isOpen: boolean;
  editingLocation: SavedLocation | null;
  recentAreas: string[];
  onClose: () => void;
  onSubmit: (values: LocationFormValues) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen,
  editingLocation,
  recentAreas,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-[#131C2B]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="location-modal-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingLocation ? 'Obyektə düzəliş et' : 'Yeni ünvan / obyekt əlavə et'}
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

        <LocationFormFields
          initialLocation={editingLocation}
          recentAreas={recentAreas}
          autoLocate={!editingLocation}
          onSubmit={onSubmit}
          onCancel={onClose}
        />
      </div>
    </div>
  );
};
