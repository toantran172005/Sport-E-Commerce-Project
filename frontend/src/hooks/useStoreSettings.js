import { useEffect, useState } from 'react';
import settingsService, { DEFAULT_STORE_SETTINGS } from '../services/settingsService.js';
import { setFreeShipThreshold } from '../utils/pricing.js';

// Cài đặt cửa hàng dùng chung cho cả trang: tải một lần, các nơi khác lấy từ bộ nhớ.
// Tự làm mới khi quay lại tab và mỗi 60 giây (để bảo trì / banner / ngưỡng freeship có hiệu lực mà không cần F5).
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
      // Lỗi mạng hoặc đang bảo trì: giữ giá trị hiện có, lần sau thử lại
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
