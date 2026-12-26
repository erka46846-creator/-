import {useCallback, useEffect, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';

export const CURRENT_APP_VERSION = '4.9.0';
const INSTALLED_VERSION_KEY = 'tz_installed_version';
const AUTO_RELOAD_GUARD_KEY = 'tz_auto_reloaded_for';

let swRegistered = false;
let swRegistration: ServiceWorkerRegistration | null = null;
let swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let needRefreshGlobal = false;
let autoUpgradeTriggered = false;
let remoteVersionCheckInFlight: Promise<string | null> | null = null;
const listeners = new Set<(val: boolean) => void>();

function notifyNeedRefresh(val: boolean) {
  needRefreshGlobal = val;
  listeners.forEach((fn) => fn(val));
}

function getStoredInstalledVersion(): string | null {
  try {
    return localStorage.getItem(INSTALLED_VERSION_KEY);
  } catch {
    return null;
  }
}

function setStoredInstalledVersion(version: string) {
  try {
    localStorage.setItem(INSTALLED_VERSION_KEY, version);
  } catch {
    // ignore storage errors
  }
}

function canAutoReloadFor(versionKey: string): boolean {
  try {
    if (sessionStorage.getItem(AUTO_RELOAD_GUARD_KEY) === versionKey) {
      return false;
    }
    sessionStorage.setItem(AUTO_RELOAD_GUARD_KEY, versionKey);
    return true;
  } catch {
    return false;
  }
}

function cleanUpdateQueryParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_tz_upd')) {
      url.searchParams.delete('_tz_upd');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore URL errors
  }
}

async function fetchRemoteVersion(): Promise<string | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null;
  if (remoteVersionCheckInFlight) return remoteVersionCheckInFlight;
  remoteVersionCheckInFlight = (async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {'Cache-Control': 'no-cache'},
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {version?: string};
      return typeof data?.version === 'string' && data.version.trim()
        ? data.version.trim()
        : null;
    } catch {
      return null;
    } finally {
      remoteVersionCheckInFlight = null;
    }
  })();
  return remoteVersionCheckInFlight;
}

async function fetchRemoteVersionMismatch(): Promise<boolean> {
  const remote = await fetchRemoteVersion();
  return Boolean(remote && remote !== CURRENT_APP_VERSION);
}

async function triggerAutoUpgrade(targetVersion: string) {
  if (autoUpgradeTriggered) return;
  if (!canAutoReloadFor(targetVersion)) {
    notifyNeedRefresh(true);
    return;
  }
  autoUpgradeTriggered = true;
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    if (swRegistration) {
      await swRegistration.update().catch(() => undefined);
      if (swRegistration.waiting) {
        try {
          swRegistration.waiting.postMessage({type: 'SKIP_WAITING'});
        } catch {
          // ignore postMessage errors
        }
      }
    }
    setStoredInstalledVersion(CURRENT_APP_VERSION);
    if (swUpdateFn && swRegistration?.waiting) {
      await swUpdateFn(true);
      window.setTimeout(() => void clearAppCachesAndReload(), 1500);
      return;
    }
  } catch {
    // continue reload
  }
  await clearAppCachesAndReload();
}

async function runSilentUpdateCheck() {
  if (typeof window === 'undefined') return;
  if (document.visibilityState !== 'visible') return;
  if (!navigator.onLine) return;
  try {
    if (swRegistration) {
      await swRegistration.update();
      if (swRegistration.waiting) {
        try {
          swRegistration.waiting.postMessage({type: 'SKIP_WAITING'});
        } catch {
          // ignore
        }
        notifyNeedRefresh(true);
        return;
      }
    }
  } catch {
    // ignore SW update check error
  }
  const remoteVersion = await fetchRemoteVersion();
  if (remoteVersion && remoteVersion !== CURRENT_APP_VERSION) {
    notifyNeedRefresh(true);
    void triggerAutoUpgrade(`remote:${remoteVersion}`);
    return;
  }
  setStoredInstalledVersion(CURRENT_APP_VERSION);
}

function ensureSwRegistered() {
  if (swRegistered || typeof window === 'undefined') return;
  swRegistered = true;
  cleanUpdateQueryParam();

  const stored = getStoredInstalledVersion();
  if (stored && stored !== CURRENT_APP_VERSION) {
    void triggerAutoUpgrade(`local:${CURRENT_APP_VERSION}`);
  } else if (!stored) {
    setStoredInstalledVersion(CURRENT_APP_VERSION);
  }

  swUpdateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      notifyNeedRefresh(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      swRegistration = registration;
      if (registration.waiting) {
        notifyNeedRefresh(true);
      }
      window.setTimeout(() => void runSilentUpdateCheck(), 2500);
      window.setInterval(() => void runSilentUpdateCheck(), 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void runSilentUpdateCheck();
        }
      });
      window.addEventListener('online', () => {
        void runSilentUpdateCheck();
      });
    },
  });
}

async function clearAppCachesAndReload() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // continue reload regardless
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_tz_upd', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

export type UpdateCheckResult = 'update' | 'latest' | 'unavailable';

export function useAppUpdate() {
  const [needRefresh, setNeedRefresh] = useState(needRefreshGlobal);
  const [isChecking, setIsChecking] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    listeners.add(setNeedRefresh);
    ensureSwRegistered();
    if (needRefreshGlobal) setNeedRefresh(true);
    return () => {
      listeners.delete(setNeedRefresh);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      let reloaded = false;
      const onControllerChange = () => {
        reloaded = true;
      };
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          onControllerChange,
          {once: true},
        );
      }

      if (swRegistration?.waiting && swUpdateFn) {
        await swUpdateFn(true);
        window.setTimeout(() => {
          if (!reloaded) {
            void clearAppCachesAndReload();
          }
        }, 1800);
        return;
      }

      await clearAppCachesAndReload();
    } catch {
      window.location.reload();
    }
  }, [isUpdating]);

  const checkForUpdate = useCallback(async (): Promise<UpdateCheckResult> => {
    setIsChecking(true);
    try {
      ensureSwRegistered();
      if (!navigator.onLine) {
        return 'unavailable';
      }

      if (await fetchRemoteVersionMismatch()) {
        notifyNeedRefresh(true);
        return 'update';
      }

      if (!('serviceWorker' in navigator)) {
        return 'latest';
      }
      if (!swRegistration) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) swRegistration = reg;
      }
      if (!swRegistration) {
        return 'latest';
      }
      await swRegistration.update();
      if (swRegistration.waiting || needRefreshGlobal) {
        notifyNeedRefresh(true);
        return 'update';
      }
      if (swRegistration.installing) {
        return await new Promise<UpdateCheckResult>((resolve) => {
          const worker = swRegistration?.installing;
          if (!worker) return resolve('latest');
          const timer = window.setTimeout(() => resolve('latest'), 4000);
          worker.addEventListener('statechange', () => {
            if (
              worker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              window.clearTimeout(timer);
              notifyNeedRefresh(true);
              resolve('update');
            } else if (worker.state === 'redundant') {
              window.clearTimeout(timer);
              resolve('latest');
            }
          });
        });
      }
      return 'latest';
    } catch {
      return 'unavailable';
    } finally {
      setIsChecking(false);
    }
  }, []);

  return {
    needRefresh,
    isChecking,
    isUpdating,
    applyUpdate,
    checkForUpdate,
  };
}
