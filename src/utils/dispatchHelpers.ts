import {DispatchEntry, DispatchStatus, GeoCoordinates} from '../types/patrol';

export function formatClockTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}`;
}

export function formatElapsedLabel(timestamp: number, now: number): string {
  const diffMinutes = Math.max(0, Math.floor((now - timestamp) / 60000));
  if (diffMinutes < 1) return 'İndi';
  if (diffMinutes < 60) return `${diffMinutes} dəq əvvəl`;
  const hours = Math.floor(diffMinutes / 60);
  const remMinutes = diffMinutes % 60;
  if (remMinutes === 0) return `${hours} saat əvvəl`;
  return `${hours} s ${remMinutes} dəq əvvəl`;
}

export function getStatusLabel(status: DispatchStatus): string {
  switch (status) {
    case 'pending':
      return 'Gözləyir';
    case 'en_route':
      return 'Yoldayam';
    case 'arrived':
      return 'Yerindəyəm';
    case 'completed':
      return 'Tamamlandı';
  }
}

export function getNextStatusAction(status: DispatchStatus): {
  next: DispatchStatus;
  label: string;
} | null {
  switch (status) {
    case 'pending':
      return {next: 'en_route', label: 'Yola çıxdım'};
    case 'en_route':
      return {next: 'arrived', label: 'Çatdım'};
    case 'arrived':
      return {next: 'completed', label: 'Tamamlandı'};
    case 'completed':
      return null;
  }
}

export function formatCoordinates(coords?: GeoCoordinates | null): string | null {
  if (
    !coords ||
    typeof coords.lat !== 'number' ||
    typeof coords.lng !== 'number' ||
    Number.isNaN(coords.lat) ||
    Number.isNaN(coords.lng)
  ) {
    return null;
  }
  return `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
}

export function buildGoogleMapsUrl(
  entry: Pick<DispatchEntry, 'area' | 'building' | 'coordinates'>,
): string {
  if (
    entry.coordinates &&
    typeof entry.coordinates.lat === 'number' &&
    typeof entry.coordinates.lng === 'number' &&
    !Number.isNaN(entry.coordinates.lat) &&
    !Number.isNaN(entry.coordinates.lng)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${entry.coordinates.lat},${entry.coordinates.lng}`;
  }
  const base = entry.area.trim();
  const hasCity = /bak[ıi]|baku/i.test(base);
  const query = base
    ? hasCity
      ? base
      : `${base}, Bakı`
    : entry.building.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function parseQuickRadioText(raw: string): {
  area: string;
  building: string;
  entranceOrCode: string;
} {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return {area: '', building: '', entranceOrCode: ''};
  }

  let working = cleaned;
  let entranceOrCode = '';
  let building = '';

  const entranceMatch = working.match(
    /(?:,?\s*)(blok\s*[\w-]+|giriş\s*[\w-]+|kod\s*[\w#*+-]+|qapı\s*[\w-]+|mərtəbə\s*\d+)/i,
  );
  if (entranceMatch) {
    entranceOrCode = entranceMatch[1].trim();
    working = working.replace(entranceMatch[0], ' ').trim();
  }

  const buildingMatch = working.match(
    /(?:,?\s*)(bina\s*[\w/-]+|ev\s*[\w/-]+|korpus\s*[\w/-]+|obyekt\s*[\w/-]+|№\s*[\w/-]+)/i,
  );
  if (buildingMatch) {
    building = buildingMatch[1].trim();
    working = working.replace(buildingMatch[0], ' ').trim();
  }

  working = working.replace(/^[,.\s]+|[,.\s]+$/g, '');

  if (!building && working.includes(',')) {
    const parts = working.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return {
        area: parts.slice(0, -1).join(', '),
        building: parts[parts.length - 1],
        entranceOrCode,
      };
    }
  }

  return {
    area: working,
    building,
    entranceOrCode,
  };
}

export function speakDispatchAddress(entry: DispatchEntry): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const parts = [
      entry.area,
      entry.building,
      entry.entranceOrCode,
      entry.note,
    ].filter(Boolean);
    const utterance = new SpeechSynthesisUtterance(parts.join('. '));
    const voices = window.speechSynthesis.getVoices();
    const azVoice = voices.find((v) => v.lang.toLowerCase().startsWith('az'));
    const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (azVoice) {
      utterance.voice = azVoice;
      utterance.lang = azVoice.lang;
    } else if (trVoice) {
      utterance.voice = trVoice;
      utterance.lang = trVoice.lang;
    } else {
      utterance.lang = 'az-AZ';
    }
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function formatShiftReport(entries: DispatchEntry[]): string {
  if (entries.length === 0) return 'Qeydə alınmış ünvan yoxdur.';
  const lines = entries.map((entry, idx) => {
    const time = formatClockTime(entry.createdAt);
    const date = formatShortDate(entry.createdAt);
    const address = [entry.area, entry.building, entry.entranceOrCode].filter(Boolean).join(', ');
    const status = getStatusLabel(entry.status);
    const endTime = entry.completedAt ? ` (${formatClockTime(entry.completedAt)})` : '';
    const notePart = entry.note ? ` — Qeyd: ${entry.note}` : '';
    return `${idx + 1}. [${date} ${time}] ${address} — ${status}${endTime}${notePart}`;
  });
  return `Patrul Növbə Hesabatı\n${lines.join('\n')}`;
}
