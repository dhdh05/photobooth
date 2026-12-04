// Tiện ích thời gian: chờ, và đếm ngược có gọi lại mỗi giây.

export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(abortError());
    }, { once: true });
  });
}

/** Lỗi khi một thao tác bị hủy qua AbortSignal (vd khách bấm Hủy). */
export function abortError() {
  return new DOMException("Đã hủy", "AbortError");
}

export function isAbort(error) {
  return error?.name === "AbortError";
}

/**
 * Đếm ngược từ `seconds` về 1, gọi onTick(giây còn lại) đúng lúc mỗi giây.
 * Tính theo mốc thời gian thật thay vì nối các setTimeout, nên không bị
 * trôi dần khi trình duyệt bận (giải mã live view, vẽ lại màn hình).
 * Truyền `signal` để dừng giữa chừng: promise bị reject với AbortError.
 */
export function countdown(seconds, onTick, signal) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    let shown = null;

    function frame(now) {
      if (signal?.aborted) {
        reject(abortError());
        return;
      }
      const elapsed = (now - start) / 1000;
      const remaining = seconds - Math.floor(elapsed);
      if (remaining <= 0) {
        resolve();
        return;
      }
      if (remaining !== shown) {
        shown = remaining;
        onTick(remaining);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
