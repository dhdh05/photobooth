// Sticker theo khuôn mặt: vẽ trực tiếp lên khung live view, và vẽ lên ảnh lúc chụp.

import { drawStickers } from "./stickers.js";
import { nextTimestamp, visionTask } from "./runtime.js";

const LIVE_INTERVAL_MS = 66; // ~15 khung/giây

/** Chạy lớp sticker trên canvas phủ lên video. Trả về hàm dừng. */
export function startStickerOverlay(video, canvas, getKeys) {
  let stopped = false;
  let landmarker = null;
  visionTask("face").then((task) => { landmarker = task; }).catch(() => {});
  const ctx = canvas.getContext("2d");
  const timer = setInterval(() => {
    if (stopped || !landmarker || video.readyState < 2 || !video.videoWidth) return;
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const keys = getKeys();
    if (!keys.length) return;
    try {
      const result = landmarker.detectForVideo(video, nextTimestamp());
      drawStickers(ctx, result.faceLandmarks ?? [], keys, canvas.width, canvas.height);
    } catch { /* khung hình lỗi: bỏ qua */ }
  }, LIVE_INTERVAL_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

/** Vẽ sticker lên một ảnh đã chụp (canvas). Không có mặt nào thì để nguyên. */
export async function burnStickers(canvas, keys) {
  if (!keys.length) return;
  const landmarker = await visionTask("face");
  const result = landmarker.detectForVideo(canvas, nextTimestamp());
  drawStickers(canvas.getContext("2d"), result.faceLandmarks ?? [], keys, canvas.width, canvas.height);
}
