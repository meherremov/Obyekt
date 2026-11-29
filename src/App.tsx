import React, {useEffect, useMemo, useRef, useState} from 'react';
import {User, onAuthStateChanged, signInWithPopup, signOut} from 'firebase/auth';
import {
  Building2,
  ClipboardList,
  Eye,
  History,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Radio,
  Search,
  Shield,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {DispatchCard} from './components/DispatchCard';
import {DispatchFormFields, DispatchFormValues, DispatchModal} from './components/DispatchForm';
import {HistoryView} from './components/HistoryView';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SavedLocationsView} from './components/SavedLocationsView';
import {PRELOADED_LOCATIONS} from './data/preloadedLocations';
import {ADMIN_EMAIL, auth, firebaseInitError, googleProvider} from './firebase';
import {useLocalStorage} from './hooks/useLocalStorage';
import {useServiceWorkerStatus} from './hooks/useOfflineReady';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {ActiveTab, DispatchEntry, DispatchStatus, SavedLocation} from './types/patrol';
import {
  AppMetaState,
  clearCompletedDispatchDocs,
  createDispatchDoc,
  createSavedLocationDoc,
  deleteDispatchDoc,
  deleteSavedLocationDoc,
  sanitizeFirestoreId,
  seedPreloadedLocationsToFirestore,
  subscribeAppMeta,
  subscribeDispatches,
  subscribeSavedLocations,
  updateDispatchDoc,
  updateSavedLocationDoc,
} from './utils/firestoreSync';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [dispatches, setDispatches] = useState<DispatchEntry[]>([]);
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

  const [activeTab, setActiveTab] = useState<ActiveTab>('active');
  const [activeSearch, setActiveSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DispatchEntry | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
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
    const unsubDispatches = subscribeDispatches(
      (items) => setDispatches(items),
      (err) => setSyncError(err),
    );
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
      unsubDispatches();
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

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const savedLocations = useMemo(() => {
    if (!appMeta?.seededPreloadedV1 && firestoreLocations.length === 0) {
      return PRELOADED_LOCATIONS;
    }
    return firestoreLocations;
  }, [appMeta, firestoreLocations]);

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
        showToast('Bu domen Firebase giriş icazələrinə əlavə edilməyib (yalnız baxış rejimi aktivdir).');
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
      setEditingEntry(null);
      showToast('Çıxış edildi — yalnız baxış rejimi aktivdir');
    } catch {
      showToast('Çıxış zamanı xəta baş verdi');
    }
  };

  const activeEntries = useMemo(() => {
    return dispatches
      .filter((d) => d.status !== 'completed')
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
        return b.createdAt - a.createdAt;
      });
  }, [dispatches]);

  const completedEntries = useMemo(() => {
    return dispatches.filter((d) => d.status === 'completed');
  }, [dispatches]);

  const filteredActiveEntries = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    return activeEntries.filter((entry) => {
      if (!q) return true;
      return (
        (entry.objectCode ?? '').toLowerCase().includes(q) ||
        entry.area.toLowerCase().includes(q) ||
        entry.building.toLowerCase().includes(q) ||
        entry.entranceOrCode.toLowerCase().includes(q) ||
        (entry.ownerName ?? '').toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q)
      );
    });
  }, [activeEntries, activeSearch]);

  const recentAreas = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of dispatches) {
      const normalized = item.area.trim();
      if (normalized && !seen.has(normalized.toLowerCase())) {
        seen.add(normalized.toLowerCase());
        list.push(normalized);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [dispatches]);

  const handleCreateOrUpdateDispatch = async (values: DispatchFormValues) => {
    if (!requireAdmin()) return;
    const timestamp = Date.now();

    if (editingEntry) {
      const updated: DispatchEntry = {
        ...editingEntry,
        objectCode: values.objectCode,
        area: values.area,
        building: values.building,
        entranceOrCode: values.entranceOrCode,
        note: values.note,
        dispatcher: values.dispatcher,
        ownerName: values.ownerName,
        phones: values.phones,
        coordinates: values.coordinates,
        priority: values.priority,
      };
      setEditingEntry(null);
      setIsModalOpen(false);
      await updateDispatchDoc(updated);
      showToast('Ünvan məlumatları yeniləndi');
      return;
    }

    const newEntry: DispatchEntry = {
      id: createId(),
      objectCode: values.objectCode,
      area: values.area,
      building: values.building,
      entranceOrCode: values.entranceOrCode,
      note: values.note,
      dispatcher: values.dispatcher,
      ownerName: values.ownerName,
      phones: values.phones,
      coordinates: values.coordinates,
      priority: values.priority,
      status: 'pending',
      createdAt: timestamp,
      pinned: false,
    };

    const label = values.objectCode
      ? `№ ${values.objectCode} · ${values.area}`
      : values.building
        ? `${values.area} · ${values.building}`
        : values.area;

    const permanentLocation: SavedLocation = {
      id: createId(),
      label,
      streetGroup: 'Əlavə edilmiş',
      objectCode: values.objectCode,
      area: values.area,
      building: values.building,
      entranceOrCode: values.entranceOrCode,
      ownerName: values.ownerName,
      phones: values.phones,
      coordinates: values.coordinates,
      note: values.note,
      usageCount: 1,
      lastUsedAt: timestamp,
    };

    setIsModalOpen(false);
    setActiveTab('active');
    await Promise.all([
      createDispatchDoc(newEntry),
      createSavedLocationDoc(permanentLocation),
    ]);
    showToast('Ünvan qeyd olundu və daimi obyektlər siyahısına əlavə edildi');
  };

  const handleStatusChange = async (id: string, nextStatus: DispatchStatus) => {
    if (!requireAdmin()) return;
    const target = dispatches.find((item) => item.id === id);
    if (!target) return;
    const timestamp = Date.now();
    const updated: DispatchEntry = {
      ...target,
      status: nextStatus,
      enRouteAt: nextStatus === 'en_route' ? timestamp : target.enRouteAt,
      arrivedAt: nextStatus === 'arrived' ? timestamp : target.arrivedAt,
      completedAt: nextStatus === 'completed' ? timestamp : target.completedAt,
      pinned: nextStatus === 'completed' ? false : target.pinned,
    };
    await updateDispatchDoc(updated);
    if (nextStatus === 'completed') {
      showToast('Ünvan tarixçəyə köçürüldü');
    }
  };

  const handleTogglePin = async (id: string) => {
    if (!requireAdmin()) return;
    const target = dispatches.find((item) => item.id === id);
    if (!target) return;
    await updateDispatchDoc({
      ...target,
      pinned: !target.pinned,
    });
  };

  const handleDeleteDispatch = async (id: string) => {
    if (!requireAdmin()) return;
    await deleteDispatchDoc(id);
    showToast('Qeyd silindi');
  };

  const handleReopenDispatch = async (id: string) => {
    if (!requireAdmin()) return;
    const target = dispatches.find((item) => item.id === id);
    if (!target) return;
    await updateDispatchDoc({
      ...target,
      status: 'pending',
      completedAt: undefined,
    });
    setActiveTab('active');
    showToast('Ünvan aktiv siyahıya qaytarıldı');
  };

  const handleClearHistory = async () => {
    if (!requireAdmin()) return;
    const ids = completedEntries.map((item) => item.id);
    if (ids.length === 0) return;
    await clearCompletedDispatchDocs(ids);
    showToast('Tamamlanmış tarixçə təmizləndi');
  };

  const handleAddSavedLocation = async (
    loc: Omit<SavedLocation, 'id' | 'usageCount' | 'lastUsedAt'>,
  ) => {
    if (!requireAdmin()) return;
    const newLoc: SavedLocation = {
      ...loc,
      id: createId(),
      usageCount: 0,
      lastUsedAt: Date.now(),
    };
    await createSavedLocationDoc(newLoc);
    showToast('Obyekt yadda saxlanıldı');
  };

  const handleUpdateSavedLocation = async (
    id: string,
    loc: Omit<SavedLocation, 'id' | 'usageCount' | 'lastUsedAt'>,
  ) => {
    if (!requireAdmin()) return;
    const existingLoc = savedLocations.find((item) => item.id === id);
    const updatedLoc: SavedLocation = {
      id,
      ...loc,
      usageCount: existingLoc?.usageCount ?? 0,
      lastUsedAt: existingLoc?.lastUsedAt ?? Date.now(),
    };
    await updateSavedLocationDoc(updatedLoc);
    showToast('Obyekt məlumatları yeniləndi');
  };

  const handleDeleteSavedLocation = async (id: string) => {
    if (!requireAdmin()) return;
    await deleteSavedLocationDoc(id);
    showToast('Obyekt silindi');
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      dispatches,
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
        dispatches?: DispatchEntry[];
        savedLocations?: SavedLocation[];
      };

      let importedCount = 0;
      const existingLocIds = new Set(firestoreLocations.map((l) => sanitizeFirestoreId(l.id)));
      const existingDispatchIds = new Set(dispatches.map((d) => sanitizeFirestoreId(d.id)));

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

      if (Array.isArray(parsed.dispatches)) {
        for (const d of parsed.dispatches) {
          if (d && typeof d.id === 'string' && typeof d.area === 'string') {
            const safeId = sanitizeFirestoreId(d.id);
            if (existingDispatchIds.has(safeId)) {
              await updateDispatchDoc({...d, id: safeId});
            } else {
              await createDispatchDoc({...d, id: safeId});
            }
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

  const handleDispatchFromSaved = async (loc: SavedLocation) => {
    if (!requireAdmin()) return;
    const timestamp = Date.now();
    const newEntry: DispatchEntry = {
      id: createId(),
      objectCode: loc.objectCode,
      area: loc.area,
      building: loc.building,
      entranceOrCode: loc.entranceOrCode,
      note: loc.note,
      dispatcher: '',
      ownerName: loc.ownerName,
      phones: loc.phones,
      coordinates: loc.coordinates,
      priority: 'normal',
      status: 'pending',
      createdAt: timestamp,
    };

    const updatedLoc: SavedLocation = {
      ...loc,
      usageCount: loc.usageCount + 1,
      lastUsedAt: timestamp,
    };

    setActiveTab('active');
    await Promise.all([createDispatchDoc(newEntry), updateSavedLocationDoc(updatedLoc)]);
    showToast(`"${loc.label}" aktiv siyahıya əlavə edildi`);
  };

  const openNewDispatchModal = () => {
    if (!requireAdmin()) return;
    setEditingEntry(null);
    setIsModalOpen(true);
  };

  const openEditDispatchModal = (entry: DispatchEntry) => {
    if (!requireAdmin()) return;
    setEditingEntry(entry);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-slate-900 transition-colors dark:bg-[#0B111B] dark:text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131C2B]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Brand */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('active');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Patrul Qeyd
          </a>

          {/* Zone 2: Desktop Nav */}
          <nav
            aria-label="Əsas bölmələr"
            className="hidden items-center gap-6 text-sm font-semibold md:flex"
          >
            <button
              type="button"
              onClick={() => setActiveTab('active')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'active'
                  ? 'border-b-2 border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Aktiv qeydlər
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('locations')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'locations'
                  ? 'border-b-2 border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Obyektlər
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'history'
                  ? 'border-b-2 border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Tarixçə
            </button>
          </nav>

          {/* Zone 3: Admin Auth + Primary Action */}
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
                  onClick={openNewDispatchModal}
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
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6 md:pb-10">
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
              <Radio className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Ərazi, obyekt və mənzil qeydləri</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{activeEntries.length} aktiv</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{completedEntries.length} tamamlanıb</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{savedLocations.length} obyekt</span>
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

        {/* Desktop 2-Column Layout / Mobile Single-Column */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Primary Workspace Column */}
          <div className="lg:col-span-8">
            {activeTab === 'active' && (
              <section className="space-y-4">
                {activeEntries.length > 0 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={activeSearch}
                      onChange={(e) => setActiveSearch(e.target.value)}
                      placeholder="Ünvan, mənzil və ya qeyd axtar..."
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-[#131C2B] dark:text-slate-100"
                    />
                  </div>
                )}

                {/* Active Dispatch Cards */}
                {filteredActiveEntries.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center dark:border-slate-800 dark:bg-[#131C2B]/60">
                    <Radio className="mx-auto h-9 w-9 text-blue-600 dark:text-blue-400" />
                    <h2 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      {activeEntries.length === 0
                        ? 'Hazırda aktiv ünvan qeydi yoxdur'
                        : 'Axtarışa uyğun ünvan tapılmadı'}
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {activeEntries.length === 0
                        ? isAdmin
                          ? 'Yeni ərazi, obyekt və ya mənzil ünvanını dərhal qeyd edin — əlavə edilən ünvan həm də daimi obyektlər siyahısına yazılacaq.'
                          : 'Bütün daimi obyekt və mənzillərə "Obyektlər" bölməsindən baxa bilərsiniz. Yeni ünvan əlavə etmək yalnız admin üçündür.'
                        : 'Axtarış sözünü dəyişərək yenidən yoxlayın.'}
                    </p>
                    {activeEntries.length === 0 && (
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={openNewDispatchModal}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700"
                          >
                            <Plus className="h-4 w-4" />
                            <span>Yeni ünvan qeyd et</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('locations')}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          <span>Obyektlər bazası ({savedLocations.length})</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredActiveEntries.map((entry, idx) => (
                      <DispatchCard
                        key={entry.id}
                        entry={entry}
                        now={now}
                        isPrimary={idx === 0}
                        isAdmin={isAdmin}
                        onStatusChange={(id, next) => void handleStatusChange(id, next)}
                        onTogglePin={(id) => void handleTogglePin(id)}
                        onEdit={openEditDispatchModal}
                        onDelete={(id) => void handleDeleteDispatch(id)}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'locations' && (
              <SavedLocationsView
                locations={savedLocations}
                isAdmin={isAdmin}
                onAddLocation={(loc) => void handleAddSavedLocation(loc)}
                onUpdateLocation={(id, loc) => void handleUpdateSavedLocation(id, loc)}
                onDeleteLocation={(id) => void handleDeleteSavedLocation(id)}
                onDispatchLocation={(loc) => void handleDispatchFromSaved(loc)}
                onExportBackup={handleExportBackup}
                onImportBackup={(file) => void handleImportBackup(file)}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                entries={completedEntries}
                isAdmin={isAdmin}
                onReopen={(id) => void handleReopenDispatch(id)}
                onDelete={(id) => void handleDeleteDispatch(id)}
                onClearAll={() => void handleClearHistory()}
              />
            )}
          </div>

          {/* Desktop Sidebar */}
          <aside className="hidden lg:col-span-4 lg:block">
            {isAdmin ? (
              <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131C2B]">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Sürətli ünvan qeydi
                </h2>
                <p className="mt-0.5 mb-4 text-xs text-slate-500 dark:text-slate-400">
                  Əlavə olunan ünvan həm aktiv siyahıya, həm də daimi obyektlərə yazılır.
                </p>
                <DispatchFormFields
                  recentAreas={recentAreas}
                  savedLocations={savedLocations}
                  onSubmit={(values) => void handleCreateOrUpdateDispatch(values)}
                />
              </div>
            ) : (
              <div className="sticky top-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131C2B]">
                <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                  <Eye className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <h2 className="font-display text-base font-bold">Yalnız baxış rejimi</h2>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Hazırda bütün obyektlərə, mənzil qeydlərinə və xəritə istiqamətlərinə baxa
                  bilərsiniz. Yeni ünvan əlavə etmək, düzəliş və silmək yalnız admin (
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {ADMIN_EMAIL}
                  </span>
                  ) üçündür.
                </p>
                <button
                  type="button"
                  onClick={() => void handleAdminLogin()}
                  disabled={authBusy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{authBusy ? 'Giriş edilir...' : 'Admin kimi daxil ol'}</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Mobil menyu"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#0B111B]/95 pb-safe"
      >
        <div className={`grid h-16 items-center ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'active'
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <ClipboardList className="h-5 w-5" />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Aktiv ({activeEntries.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('locations')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'locations'
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Building2 className="h-5 w-5" />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Obyektlər
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'history'
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <History className="h-5 w-5" />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Tarixçə
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openNewDispatchModal}
              className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-blue-700 transition-colors hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <Plus className="h-5 w-5" />
              <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">Qeyd et</span>
            </button>
          )}
        </div>
      </nav>

      {/* Bottom Sheet / Modal for Admin Adding or Editing Dispatch */}
      {isAdmin && (
        <DispatchModal
          isOpen={isModalOpen}
          editingEntry={editingEntry}
          recentAreas={recentAreas}
          savedLocations={savedLocations}
          onClose={() => {
            setIsModalOpen(false);
            setEditingEntry(null);
          }}
          onSubmit={(values) => void handleCreateOrUpdateDispatch(values)}
        />
      )}

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 truncate rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg md:bottom-6 dark:border-slate-700 dark:bg-slate-800"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
