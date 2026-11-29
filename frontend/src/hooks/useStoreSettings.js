import { useEffect, useState } from 'react';
import settingsService, { DEFAULT_STORE_SETTINGS } from '../services/settingsService.js';
import { setFreeShipThreshold } from '../utils/pricing.js';

const REFRESH_MS = 60_000;

let current = DEFAULT_STORE_SETTINGS;
let loaded = false;
let inflight = null;
let lastFetch = 0;
let timer = null;
const listeners = new Set();

function apply(next) {
  current = { ...DEFAULT_STORE_SETTINGS, ...(next || {}) };
  setFreeShipThreshold(current.freeShipThreshold);
  loaded = true;
  listeners.forEach((fn) => fn(current));
}

export function refreshStoreSettings() {
  if (inflight) return inflight;
  inflight = settingsService
    .getStore()
    .then((data) => {
      lastFetch = Date.now();
      apply(data);
    })
    .catch(() => {
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Cập nhật bộ nhớ sau khi admin lưu để giao diện đổi ngay. */
export function setStoreSettingsCache(next) {
  lastFetch = Date.now();
  apply({ ...current, ...(next || {}) });
}

function startAutoRefresh() {
  if (timer || typeof window === 'undefined') return;
  const tick = () => {
    if (document.visibilityState === 'visible' && Date.now() - lastFetch >= REFRESH_MS) {
      refreshStoreSettings();
    }
  };
  timer = window.setInterval(tick, REFRESH_MS);
  document.addEventListener('visibilitychange', tick);
}

export default function useStoreSettings() {
  const [settings, setSettings] = useState(current);

  useEffect(() => {
    listeners.add(setSettings);
    setSettings(current);
    if (!loaded) refreshStoreSettings();
    startAutoRefresh();
    return () => {
      listeners.delete(setSettings);
    };
  }, []);

  return settings;
}
