import {useCallback, useEffect, useRef, useState} from 'react';
import {GeoCoordinates} from '../types/patrol';

export function useCurrentLocation(initialCoords: GeoCoordinates | null = null) {
  const [coords, setCoords] = useState<GeoCoordinates | null>(initialCoords);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isSupported =
    typeof navigator !== 'undefined' && 'geolocation' in navigator;

  const fetchCurrentLocation = useCallback((): Promise<GeoCoordinates | null> => {
    if (!isSupported) {
      if (mountedRef.current) {
        setError('Bu cihazda GPS məkan xidməti dəstəklənmir.');
        setIsLocating(false);
      }
      return Promise.resolve(null);
    }

    if (mountedRef.current) {
      setIsLocating(true);
      setError(null);
    }

    return new Promise((resolve) => {
      try {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const nextCoords: GeoCoordinates = {
              lat: Number(position.coords.latitude.toFixed(6)),
              lng: Number(position.coords.longitude.toFixed(6)),
              accuracy: Math.round(position.coords.accuracy),
              capturedAt: Date.now(),
            };
            if (mountedRef.current) {
              setCoords(nextCoords);
              setIsLocating(false);
              setError(null);
            }
            resolve(nextCoords);
          },
          (geoError) => {
            let message = 'Hazırkı məkan müəyyən edilə bilmədi.';
            if (geoError.code === geoError.PERMISSION_DENIED) {
              message = 'Məkan icazəsi verilməyib. Brauzer ayarlarından GPS icazəsini aktiv edin.';
            } else if (geoError.code === geoError.TIMEOUT) {
              message = 'Məkan sorğusu vaxt aşımına uğradı. Yenidən cəhd edin.';
            }
            if (mountedRef.current) {
              setError(message);
              setIsLocating(false);
            }
            resolve(null);
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 30000,
          },
        );
      } catch {
        if (mountedRef.current) {
          setError('Bu mühitdə GPS məkan icazəsi bloklanıb.');
          setIsLocating(false);
        }
        resolve(null);
      }
    });
  }, [isSupported]);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setError(null);
  }, []);

  return {
    isSupported,
    coords,
    setCoords,
    isLocating,
    error,
    setError,
    fetchCurrentLocation,
    clearLocation,
  };
}
