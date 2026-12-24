// Chụp bằng cử chỉ: chờ tới khi có người giơ tay chữ V hoặc ngón cái (giữ khoảng nửa giây).
// Nguồn hình là <video> (camera trình duyệt) hoặc <img> (live view MJPEG của kiosk).

import { nextTimestamp, visionTask } from "./runtime.js";

const GESTURES = new Set(["Victory", "Thumb_Up"]);
const MIN_SCORE = 0.6;
const HOLD_FRAMES = 4;          // số lần nhận liên tiếp, chống nhận nhầm
const INTERVAL_MS = 120;        // ~8 lần/giây là đủ, đỡ nóng máy

/** Kết quả của GestureRecognizer có cử chỉ chụp không. */
export function hasShutterGesture(result) {
  return (result?.gestures ?? []).some((hand) => hand.some((g) => GESTURES.has(g.categoryName) && g.score >= MIN_SCORE));
}

/** Tải sẵn mô hình (gọi sớm cho đỡ chờ lúc chụp). Lỗi được trả về để báo cho người dùng. */
export function preloadGesture() {
  return visionTask("gesture");
}

/**
 * Chờ cử chỉ chụp. Hủy bằng signal (ném AbortError).
 * onProgress(0..1): tiến độ giữ tay, để vẽ vòng tròn cho khách biết máy đã thấy.
 */
export async function waitForGesture(source, signal, onProgress = () => {}) {
  const recognizer = await visionTask("gesture");
  let streak = 0; // số lần thấy cử chỉ liên tiếp
  return new Promise((resolve, reject) => {
    const stop = () => clearInterval(timer);
    const onAbort = () => {
      stop();
      reject(new DOMException("Aborted", "AbortError"));
    };
    if (signal?.aborted) return onAbort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setInterval(() => {
      if (!isReady(source)) return;
      let seen = false;
      try {
        seen = hasShutterGesture(recognizer.recognizeForVideo(source, nextTimestamp()));
      } catch { /* khung hình lỗi: bỏ qua */ }
      streak = seen ? streak + 1 : 0;
      onProgress(Math.min(1, streak / HOLD_FRAMES));
      if (streak >= HOLD_FRAMES) {
        stop();
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }
    }, INTERVAL_MS);
  });
}

function isReady(source) {
  if (source instanceof HTMLVideoElement) return source.readyState >= 2 && source.videoWidth > 0;
  return source.complete && source.naturalWidth > 0;
}
