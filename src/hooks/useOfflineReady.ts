import {useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';

export function useServiceWorkerStatus() {
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    try {
      const updateSW = registerSW({
        immediate: true,
        onOfflineReady() {
          setIsOfflineReady(true);
        },
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration?.active) {
            setIsOfflineReady(true);
          }
        },
        onRegisterError() {
          // Ignore service worker registration errors in restricted browsers/WebViews
        },
      });
      updateSWRef.current = updateSW;
    } catch {
      // Ignore service worker failures safely
    }
  }, []);

  const applyUpdate = () => {
    if (updateSWRef.current) {
      void updateSWRef.current(true);
    }
  };

  return {
    isOfflineReady,
    needRefresh,
    applyUpdate,
  };
}
