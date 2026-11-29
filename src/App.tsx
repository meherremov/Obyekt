import React, {useEffect, useMemo, useRef, useState} from 'react';
import {User, onAuthStateChanged, signInWithPopup, signOut} from 'firebase/auth';
import {
  Eye,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Plus,
  Shield,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {LocationFormFields, LocationFormValues, LocationModal} from './components/LocationForm';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SavedLocationsView} from './components/SavedLocationsView';
import {PRELOADED_LOCATIONS} from './data/preloadedLocations';
import {ADMIN_EMAIL, auth, firebaseInitError, googleProvider} from './firebase';
import {useLocalStorage} from './hooks/useLocalStorage';
import {useServiceWorkerStatus} from './hooks/useOfflineReady';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {SavedLocation} from './types/patrol';
import {
  AppMetaState,
  createSavedLocationDoc,
  deleteSavedLocationDoc,
  sanitizeFirestoreId,
  seedPreloadedLocationsToFirestore,
  subscribeAppMeta,
  subscribeSavedLocations,
  updateSavedLocationDoc,
} from './utils/firestoreSync';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [firestoreLocations, setFirestoreLocations] = useState<SavedLocation[]>([]);
  const [appMeta, setAppMeta] = useState<AppMetaState | null>(null);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncError, setSyncError] = useState<Error | null>(null);

  const [theme, setTheme] = useLocalStorage<'light' | 'dark'>(
    'patrol_theme_v1',
    typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches)
      ? 'dark'
      : 'light',
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<SavedLocation | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const seedingStartedRef = useRef(false);

  const isOnline = useOnlineStatus();
  const {isOfflineReady, needRefresh, applyUpdate} = useServiceWorkerStatus();

  const isAdmin = Boolean(
    user && user.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified,
  );

  if (syncError) {
    throw syncError;
  }

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B111B' : '#F4F6F8');
    }
  }, [theme]);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubLocations = subscribeSavedLocations(
      (items) => setFirestoreLocations(items),
      (err) => setSyncError(err),
    );
    const unsubMeta = subscribeAppMeta(
      (meta) => {
        setAppMeta(meta);
        setMetaLoaded(true);
      },
      (err) => setSyncError(err),
    );

    return () => {
      unsubLocations();
      unsubMeta();
    };
  }, []);

  useEffect(() => {
    if (
      authReady &&
      isAdmin &&
      metaLoaded &&
      !appMeta?.seededPreloadedV1 &&
      !seedingStartedRef.current
    ) {
      seedingStartedRef.current = true;
      const existingIds = new Set(firestoreLocations.map((item) => sanitizeFirestoreId(item.id)));
      void seedPreloadedLocationsToFirestore(PRELOADED_LOCATIONS, existingIds).catch((err) => {
        seedingStartedRef.current = false;
        setSyncError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  }, [authReady, isAdmin, metaLoaded, appMeta, firestoreLocations]);

  const savedLocations = useMemo(() => {
    if (!appMeta?.seededPreloadedV1 && firestoreLocations.length === 0) {
      return PRELOADED_LOCATIONS;
    }
    return firestoreLocations;
  }, [appMeta, firestoreLocations]);

  const recentAreas = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const sorted = [...savedLocations].sort(
      (a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0),
    );
    for (const item of sorted) {
      const normalized = item.area.trim();
      if (normalized && !seen.has(normalized.toLowerCase())) {
        seen.add(normalized.toLowerCase());
        list.push(normalized);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [savedLocations]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2800);
  };

  const requireAdmin = (): boolean => {
    if (!isAdmin) {
      showToast(`Əlavə etmək və silmək yalnız admin (${ADMIN_EMAIL}) üçündür`);
      return false;
    }
    return true;
  };

  const handleAdminLogin = async () => {
    if (!auth || !googleProvider) {
      showToast('Giriş xidməti bu brauzerdə aktivləşdirilə bilmədi');
      return;
    }
    setAuthBusy(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const email = credential.user.email?.toLowerCase();
      if (email === ADMIN_EMAIL && credential.user.emailVerified) {
        showToast('Admin girişi təsdiqləndi');
      } else {
        showToast(
          `Yalnız ${ADMIN_EMAIL} admin səlahiyyətinə malikdir. Hazırda yalnız baxış rejimindəsiniz.`,
        );
      }
    } catch (error) {
      const code = (error as {code?: string})?.code;
      if (code === 'auth/popup-closed-by-user') {
        showToast('Giriş pəncərəsi bağlandı');
      } else if (code === 'auth/popup-blocked') {
        showToast('Brauzer giriş pəncərəsini blokladı. Zəhmət olmasa icazə verin.');
      } else if (code === 'auth/unauthorized-domain') {
        showToast(
          'Bu domen Firebase giriş icazələrinə əlavə edilməyib (yalnız baxış rejimi aktivdir).',
        );
      } else {
        showToast('Giriş zamanı xəta baş verdi');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      setIsModalOpen(false);
      setEditingLocation(null);
      showToast('Çıxış edildi — yalnız baxış rejimi aktivdir');
    } catch {
      showToast('Çıxış zamanı xəta baş verdi');
    }
  };

  const handleSaveLocation = async (values: LocationFormValues) => {
    if (!requireAdmin()) return;
    const timestamp = Date.now();

    if (editingLocation) {
      const label = editingLocation.objectCode
        ? `№ ${editingLocation.objectCode} · ${values.area}`
        : values.building
          ? `${values.area} · ${values.building}`
          : values.area;

      const updated: SavedLocation = {
        ...editingLocation,
        label,
        streetGroup: values.streetGroup,
        area: values.area,
        building: values.building,
        entranceOrCode: values.entranceOrCode,
        ownerName: values.ownerName,
        phones: values.phones,
        coordinates: values.coordinates,
        note: values.note,
        lastUsedAt: timestamp,
      };
      setEditingLocation(null);
      setIsModalOpen(false);
      await updateSavedLocationDoc(updated);
      showToast('Obyekt məlumatları yeniləndi');
      return;
    }

    const label = values.building ? `${values.area} · ${values.building}` : values.area;

    const newLoc: SavedLocation = {
      id: createId(),
      label,
      streetGroup: values.streetGroup,
      area: values.area,
      building: values.building,
      entranceOrCode: values.entranceOrCode,
      ownerName: values.ownerName,
      phones: values.phones,
      coordinates: values.coordinates,
      note: values.note,
      usageCount: 0,
      lastUsedAt: timestamp,
    };

    setIsModalOpen(false);
    await createSavedLocationDoc(newLoc);
    showToast('Ünvan daimi obyekt və mənzillər siyahısına əlavə edildi');
  };

  const handleDeleteSavedLocation = async (id: string) => {
    if (!requireAdmin()) return;
    await deleteSavedLocationDoc(id);
    showToast('Obyekt silindi');
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      savedLocations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `patrul-qeyd-nusxe-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Ehtiyat nüsxə cihazınıza yükləndi');
  };

  const handleImportBackup = async (file: File) => {
    if (!requireAdmin()) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        savedLocations?: SavedLocation[];
      };

      let importedCount = 0;
      const existingLocIds = new Set(firestoreLocations.map((l) => sanitizeFirestoreId(l.id)));

      if (Array.isArray(parsed.savedLocations)) {
        for (const loc of parsed.savedLocations) {
          if (loc && typeof loc.id === 'string' && typeof loc.area === 'string') {
            const safeId = sanitizeFirestoreId(loc.id);
            if (existingLocIds.has(safeId)) {
              await updateSavedLocationDoc({...loc, id: safeId});
            } else {
              await createSavedLocationDoc({...loc, id: safeId});
            }
            importedCount += 1;
          }
        }
      }

      showToast(
        importedCount > 0
          ? `Ehtiyat nüsxə bərpa edildi (${importedCount} obyekt)`
          : 'Ehtiyat nüsxə bərpa edildi',
      );
    } catch {
      showToast('Fayl formatı düzgün deyil');
    }
  };

  const openNewLocationModal = () => {
    if (!requireAdmin()) return;
    setEditingLocation(null);
    setIsModalOpen(true);
  };

  const openEditLocationModal = (loc: SavedLocation) => {
    if (!requireAdmin()) return;
    setEditingLocation(loc);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-slate-900 transition-colors dark:bg-[#0B111B] dark:text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131C2B]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Patrul Qeyd
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Gündüz rejiminə keç' : 'Gecə rejiminə keç'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={openNewLocationModal}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Yeni ünvan</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label="Admin çıxışı"
                  title="Admin çıxışı"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Çıxış</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    aria-label="Hesabdan çıxış"
                    title="Hesabdan çıxış"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:inline">Çıxış</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleAdminLogin()}
                  disabled={authBusy}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-60 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>{authBusy ? 'Giriş edilir...' : 'Admin girişi'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
        <OfflineIndicator
          isOfflineReady={isOfflineReady}
          needRefresh={needRefresh}
          onApplyUpdate={applyUpdate}
        />

        {firebaseInitError && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            Onlayn sinxronizasiya məhduddur — cihazdakı əsas obyekt bazası yalnız baxış rejimində açılıb.
          </div>
        )}

        {/* Workspace Utility Toolbar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Ərazi, obyekt və mənzil qeydləri</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{savedLocations.length} qeyd</span>
            <span aria-hidden="true">·</span>
            {isAdmin ? (
              <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>Admin ({ADMIN_EMAIL})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {user?.email ? `Yalnız baxış (${user.email})` : 'Yalnız baxış rejimi'}
                </span>
              </span>
            )}
            {(isOfflineReady || !isOnline) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>{isOnline ? 'Oflayn hazırdır' : 'Oflayn rejim'}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="hidden min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 md:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span>Gündüz rejimi</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" />
                  <span>Gecə rejimi</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Layout: Full directory for viewers, 2-column with quick-add sidebar on desktop for Admin */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className={isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <SavedLocationsView
              locations={savedLocations}
              isAdmin={isAdmin}
              onOpenAdd={openNewLocationModal}
              onOpenEdit={openEditLocationModal}
              onDeleteLocation={(id) => void handleDeleteSavedLocation(id)}
              onExportBackup={handleExportBackup}
              onImportBackup={(file) => void handleImportBackup(file)}
            />
          </div>

          {isAdmin && (
            <aside className="hidden lg:col-span-4 lg:block">
              <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131C2B]">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Yeni ünvan əlavə et
                </h2>
                <p className="mt-0.5 mb-4 text-xs text-slate-500 dark:text-slate-400">
                  Əlavə olunan ünvan birbaşa daimi obyekt və mənzillər siyahısına yazılır.
                </p>
                <LocationFormFields
                  recentAreas={recentAreas}
                  onSubmit={(values) => void handleSaveLocation(values)}
                />
              </div>
            </aside>
          )}
        </div>
      </main>

      {/* Modal for Admin Adding or Editing Permanent Location */}
      {isAdmin && (
        <LocationModal
          isOpen={isModalOpen}
          editingLocation={editingLocation}
          recentAreas={recentAreas}
          onClose={() => {
            setIsModalOpen(false);
            setEditingLocation(null);
          }}
          onSubmit={(values) => void handleSaveLocation(values)}
        />
      )}

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 truncate rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
