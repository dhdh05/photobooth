// Video "xoay quanh khoảnh khắc" từ ảnh nhiều góc: mỗi tấm chạy qua lần lượt các góc rồi quay về,
// giống hiệu ứng bullet-time. Dùng lại bộ mã hóa MP4 của video tua nhanh (WebCodecs).

import { canEncodeTimelapse, encodeTimelapse } from "../timelapse/encoder.js";

const HOLD_FRAMES = 3;   // mỗi góc giữ 3 khung (~0,12 giây ở 25 khung/giây)
const SWEEPS = 2;        // mỗi tấm xoay đi xoay về 2 lần
const MAX_WIDTH = 1280;

/** Thứ tự khung: góc 0 → N-1 rồi về 1, lặp SWEEPS lần. */
export function sweepOrder(viewCount, sweeps = SWEEPS) {
  if (viewCount < 2) return [0];
  const forward = [...Array(viewCount).keys()];
  const back = forward.slice(1, -1).reverse();
  return Array.from({ length: sweeps }, () => [...forward, ...back]).flat();
}

export function canMakeBulletTime() {
  return canEncodeTimelapse();
}

/**
 * mainShots: ảnh của máy chính (theo thứ tự tấm, tấm 1 ở vị trí 0).
 * angles: { byShot: Map(shot → Blob[]) } từ angle-collector.
 */
export async function encodeBulletTime(mainShots, angles, onProgress = () => {}) {
  const frames = [];
  for (const [shot, views] of angles.byShot) {
    const all = [mainShots[shot - 1], ...views].filter(Boolean);
    if (all.length < 2) continue;
    for (const index of sweepOrder(all.length)) for (let k = 0; k < HOLD_FRAMES; k += 1) frames.push(all[index]);
  }
  if (frames.length < 2) return null;
  const first = await createImageBitmap(frames[0]);
  const scale = Math.min(1, MAX_WIDTH / first.width);
  const width = even(first.width * scale), height = even(first.height * scale);
  first.close();
  return encodeTimelapse({ frames, width, height }, { onProgress });
}

function even(value) {
  return Math.max(2, Math.round(value / 2) * 2);
}
