// Nơi lưu cài đặt Tính năng thêm.
// - Kiosk: lưu trên máy chủ (TV trình chiếu cũng đọc được, khởi động lại vẫn giữ).
// - Trang khách: lưu riêng trên từng máy (localStorage).

import { getJSON, putJSON } from "/photobooth/shared/js/api.js";
import { normalizeExtras } from "./features.js";

const LOCAL_KEY = "photobooth.extras";

export const localExtrasStore = {
  async load() {
    try { return normalizeExtras(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null")); } catch { return normalizeExtras(null); }
  },
  async save(extras) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(extras)); } catch { /* trình duyệt chặn lưu: chỉ có tác dụng lần này */ }
    return extras;
  },
};

export const serverExtrasStore = {
  async load() { return normalizeExtras(await getJSON("/api/extras")); },
  async save(extras) { return normalizeExtras(await putJSON("/api/extras", extras)); },
};
