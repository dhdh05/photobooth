// Chờ tới lúc chụp ở chế độ cử chỉ: giơ tay chữ V / ngón cái, hoặc bấm nút Chụp (dự phòng).
// Không tải được mô hình thì báo một lần và chỉ còn nút Chụp.

import { showToast } from "/photobooth/shared/js/toast.js";
import { waitForGesture } from "./gesture.js";

let warned = false;

/**
 * @param {{ source: HTMLVideoElement|HTMLImageElement, button: HTMLElement, hint: HTMLElement, signal: AbortSignal }} options
 */
export async function waitGestureOrButton({ source, button, hint, signal }) {
  const local = new AbortController();
  const stopLocal = () => local.abort();
  signal.addEventListener("abort", stopLocal, { once: true });
  hint.hidden = false;
  hint.style.setProperty("--hold", "0");
  button.hidden = false;
  try {
    await Promise.race([
      waitForGesture(source, local.signal, (progress) => hint.style.setProperty("--hold", String(progress))).catch((error) => {
        if (error.name === "AbortError") throw error;
        if (!warned) showToast(`${error.message} Bấm nút Chụp thay cho cử chỉ.`, 5000);
        warned = true;
        return new Promise(() => {}); // chỉ còn chờ nút bấm
      }),
      new Promise((resolve) => button.addEventListener("click", resolve, { once: true, signal: local.signal })),
    ]);
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  } finally {
    local.abort();
    signal.removeEventListener("abort", stopLocal);
    hint.hidden = true;
    button.hidden = true;
  }
}
