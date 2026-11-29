export type DispatchStatus = 'pending' | 'en_route' | 'arrived' | 'completed';

export type DispatchPriority = 'normal' | 'urgent';

export interface GeoCoordinates {
  lat: number;
  lng: number;
  accuracy?: number;
  capturedAt?: number;
}

export interface DispatchEntry {
  id: string;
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
  status: DispatchStatus;
  createdAt: number;
  enRouteAt?: number;
  arrivedAt?: number;
  completedAt?: number;
  pinned?: boolean;
}

export interface SavedLocation {
  id: string;
  label: string;
  streetGroup?: string;
  objectCode?: string;
  area: string;
  building: string;
  entranceOrCode: string;
  ownerName?: string;
  phones?: string[];
  coordinates?: GeoCoordinates;
  note: string;
  usageCount: number;
  lastUsedAt: number;
}

export type ActiveTab = 'active' | 'locations' | 'history';
