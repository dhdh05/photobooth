// Tải bảng màu + thông số hiệu ứng của một kiểu màu phim từ máy chủ (tính bằng đúng công thức Python),
// để ảnh ghép trên điện thoại ra màu giống ảnh ghép trên máy chủ.

import { getJSON } from "/photobooth/shared/js/api.js";

const cache = new Map();

export function loadFilm(key) {
  if (!cache.has(key)) {
    cache.set(key, getJSON(`/photobooth/data/film/${key}.json`).catch((error) => {
      cache.delete(key); // lỗi mạng: lần sau tải lại
      throw error;
    }));
  }
  return cache.get(key);
}
