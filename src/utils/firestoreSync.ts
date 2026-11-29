import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from '../firebase';
import {DispatchEntry, GeoCoordinates, SavedLocation} from '../types/patrol';

export interface AppMetaState {
  seededPreloadedV1: boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function sanitizeFirestoreId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (cleaned && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampString(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function clampPhones(phones: string[] | undefined): string[] | undefined {
  if (!phones || phones.length === 0) return undefined;
  const cleaned = phones
    .map((p) => p.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 10);
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeCoordinates(coords: GeoCoordinates | undefined): GeoCoordinates | undefined {
  if (
    !coords ||
    typeof coords.lat !== 'number' ||
    typeof coords.lng !== 'number' ||
    Number.isNaN(coords.lat) ||
    Number.isNaN(coords.lng) ||
    coords.lat < -90 ||
    coords.lat > 90 ||
    coords.lng < -180 ||
    coords.lng > 180
  ) {
    return undefined;
  }
  const clean: GeoCoordinates = {
    lat: coords.lat,
    lng: coords.lng,
  };
  if (
    typeof coords.accuracy === 'number' &&
    !Number.isNaN(coords.accuracy) &&
    coords.accuracy >= 0 &&
    coords.accuracy <= 100000
  ) {
    clean.accuracy = Math.round(coords.accuracy);
  }
  if (
    typeof coords.capturedAt === 'number' &&
    !Number.isNaN(coords.capturedAt) &&
    coords.capturedAt >= 0
  ) {
    clean.capturedAt = Math.floor(coords.capturedAt);
  }
  return clean;
}

function buildSavedLocationPayload(loc: SavedLocation, isNew: boolean): Record<string, unknown> {
  const safeId = sanitizeFirestoreId(loc.id);
  const safeArea = clampString(loc.area, 240) || 'Ünvan';
  const safeLabel = clampString(loc.label, 300) || safeArea;

  const payload: Record<string, unknown> = {
    id: safeId,
    label: safeLabel,
    area: safeArea,
    building: clampString(loc.building, 160),
    entranceOrCode: clampString(loc.entranceOrCode, 240),
    note: clampString(loc.note, 1000),
    usageCount: Math.max(0, Math.min(1000000, Math.floor(loc.usageCount || 0))),
    lastUsedAt: Math.max(0, Math.floor(loc.lastUsedAt || 0)),
    updatedAt: serverTimestamp(),
  };

  if (isNew) {
    payload.createdAt = serverTimestamp();
  }

  const streetGroup = clampString(loc.streetGroup, 120);
  if (streetGroup) payload.streetGroup = streetGroup;

  const objectCode = clampString(loc.objectCode, 40);
  if (objectCode) payload.objectCode = objectCode;

  const ownerName = clampString(loc.ownerName, 160);
  if (ownerName) payload.ownerName = ownerName;

  const phones = clampPhones(loc.phones);
  if (phones) payload.phones = phones;

  const coordinates = sanitizeCoordinates(loc.coordinates);
  if (coordinates) payload.coordinates = coordinates;

  return payload;
}

function buildDispatchPayload(entry: DispatchEntry, isNew: boolean): Record<string, unknown> {
  const safeId = sanitizeFirestoreId(entry.id);
  const safeArea = clampString(entry.area, 240) || 'Ünvan';

  const payload: Record<string, unknown> = {
    id: safeId,
    area: safeArea,
    building: clampString(entry.building, 160),
    entranceOrCode: clampString(entry.entranceOrCode, 240),
    note: clampString(entry.note, 1000),
    dispatcher: clampString(entry.dispatcher, 120),
    priority: entry.priority === 'urgent' ? 'urgent' : 'normal',
    status:
      entry.status === 'en_route' || entry.status === 'arrived' || entry.status === 'completed'
        ? entry.status
        : 'pending',
    updatedAt: serverTimestamp(),
  };

  if (isNew) {
    payload.createdAt = serverTimestamp();
  }

  const objectCode = clampString(entry.objectCode, 40);
  if (objectCode) payload.objectCode = objectCode;

  const ownerName = clampString(entry.ownerName, 160);
  if (ownerName) payload.ownerName = ownerName;

  const phones = clampPhones(entry.phones);
  if (phones) payload.phones = phones;

  const coordinates = sanitizeCoordinates(entry.coordinates);
  if (coordinates) payload.coordinates = coordinates;

  if (typeof entry.enRouteAt === 'number' && entry.enRouteAt >= 0) {
    payload.enRouteAt = Math.floor(entry.enRouteAt);
  }
  if (typeof entry.arrivedAt === 'number' && entry.arrivedAt >= 0) {
    payload.arrivedAt = Math.floor(entry.arrivedAt);
  }
  if (typeof entry.completedAt === 'number' && entry.completedAt >= 0) {
    payload.completedAt = Math.floor(entry.completedAt);
  }
  if (typeof entry.pinned === 'boolean') {
    payload.pinned = entry.pinned;
  }

  return payload;
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number' && !Number.isNaN(value)) {
    return value;
  }
  return Date.now();
}

export function subscribeSavedLocations(
  onData: (items: SavedLocation[]) => void,
  onError: (err: Error) => void,
): () => void {
  if (!db) return () => {};
  const path = 'savedLocations';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: SavedLocation[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data({serverTimestamps: 'estimate'});
        return {
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          label: typeof d.label === 'string' ? d.label : String(d.area ?? ''),
          streetGroup: typeof d.streetGroup === 'string' ? d.streetGroup : undefined,
          objectCode: typeof d.objectCode === 'string' ? d.objectCode : undefined,
          area: typeof d.area === 'string' ? d.area : '',
          building: typeof d.building === 'string' ? d.building : '',
          entranceOrCode: typeof d.entranceOrCode === 'string' ? d.entranceOrCode : '',
          ownerName: typeof d.ownerName === 'string' ? d.ownerName : undefined,
          phones: Array.isArray(d.phones) ? d.phones.filter((p): p is string => typeof p === 'string') : undefined,
          coordinates: sanitizeCoordinates(d.coordinates as GeoCoordinates | undefined),
          note: typeof d.note === 'string' ? d.note : '',
          usageCount: typeof d.usageCount === 'number' ? d.usageCount : 0,
          lastUsedAt: typeof d.lastUsedAt === 'number' ? d.lastUsedAt : 0,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeDispatches(
  onData: (items: DispatchEntry[]) => void,
  onError: (err: Error) => void,
): () => void {
  if (!db) return () => {};
  const path = 'dispatches';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: DispatchEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data({serverTimestamps: 'estimate'});
        return {
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          area: typeof d.area === 'string' ? d.area : '',
          building: typeof d.building === 'string' ? d.building : '',
          entranceOrCode: typeof d.entranceOrCode === 'string' ? d.entranceOrCode : '',
          note: typeof d.note === 'string' ? d.note : '',
          dispatcher: typeof d.dispatcher === 'string' ? d.dispatcher : '',
          objectCode: typeof d.objectCode === 'string' ? d.objectCode : undefined,
          ownerName: typeof d.ownerName === 'string' ? d.ownerName : undefined,
          phones: Array.isArray(d.phones) ? d.phones.filter((p): p is string => typeof p === 'string') : undefined,
          coordinates: sanitizeCoordinates(d.coordinates as GeoCoordinates | undefined),
          priority: d.priority === 'urgent' ? 'urgent' : 'normal',
          status:
            d.status === 'en_route' || d.status === 'arrived' || d.status === 'completed'
              ? d.status
              : 'pending',
          createdAt: toMillis(d.createdAt),
          enRouteAt: typeof d.enRouteAt === 'number' ? d.enRouteAt : undefined,
          arrivedAt: typeof d.arrivedAt === 'number' ? d.arrivedAt : undefined,
          completedAt: typeof d.completedAt === 'number' ? d.completedAt : undefined,
          pinned: typeof d.pinned === 'boolean' ? d.pinned : false,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAppMeta(
  onData: (meta: AppMetaState | null) => void,
  onError: (err: Error) => void,
): () => void {
  if (!db) {
    onData(null);
    return () => {};
  }
  const path = 'meta/appState';
  return onSnapshot(
    doc(db, 'meta', 'appState'),
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      const d = docSnap.data();
      onData({
        seededPreloadedV1: Boolean(d.seededPreloadedV1),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createSavedLocationDoc(loc: SavedLocation): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirestoreId(loc.id);
  const path = `savedLocations/${safeId}`;
  try {
    await setDoc(doc(db, 'savedLocations', safeId), buildSavedLocationPayload(loc, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedLocationDoc(loc: SavedLocation): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirestoreId(loc.id);
  const path = `savedLocations/${safeId}`;
  try {
    await updateDoc(doc(db, 'savedLocations', safeId), buildSavedLocationPayload(loc, false));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedLocationDoc(id: string): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirestoreId(id);
  const path = `savedLocations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'savedLocations', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createDispatchDoc(entry: DispatchEntry): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirestoreId(entry.id);
  const path = `dispatches/${safeId}`;
  try {
    await setDoc(doc(db, 'dispatches', safeId), buildDispatchPayload(entry, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDispatchDoc(entry: DispatchEntry): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirestoreId(entry.id);
  const path = `dispatches/${safeId}`;
  try {
    await updateDoc(doc(db, 'dispatches', safeId), buildDispatchPayload(entry, false));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDispatchDoc(id: string): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirestoreId(id);
  const path = `dispatches/${safeId}`;
  try {
    await deleteDoc(doc(db, 'dispatches', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCompletedDispatchDocs(ids: string[]): Promise<void> {
  if (!db) return;
  const chunkSize = 400;
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      const safeId = sanitizeFirestoreId(id);
      batch.delete(doc(db, 'dispatches', safeId));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'dispatches');
    }
  }
}

export async function seedPreloadedLocationsToFirestore(
  locations: SavedLocation[],
  existingIds: Set<string>,
): Promise<void> {
  if (!db) return;
  const missing = locations.filter((loc) => !existingIds.has(sanitizeFirestoreId(loc.id)));
  const chunkSize = 400;

  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const loc of chunk) {
      const safeId = sanitizeFirestoreId(loc.id);
      batch.set(doc(db, 'savedLocations', safeId), buildSavedLocationPayload(loc, true));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'savedLocations');
    }
  }

  try {
    await setDoc(doc(db, 'meta', 'appState'), {
      seededPreloadedV1: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/appState');
  }
}
