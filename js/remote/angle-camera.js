// Máy xem làm camera phụ (Chụp nhiều góc): mở camera sau của máy này, máy camera chính báo "chụp"
// là chụp ngay và gửi ảnh về. Hình của máy này hiện nhỏ ở góc màn xem.

import { grabFrame } from "/photobooth/shared/js/media/capture.js";
import { openCamera, stopCamera } from "/photobooth/shared/js/media/camera.js";
import { showToast } from "/photobooth/shared/js/toast.js";

const MAX_WIDTH = 1280; // đủ cho video xoay, gửi qua mạng cho nhanh

export function createAngleCamera() {
  const button = document.getElementById("viewer-angle");
  const preview = document.getElementById("viewer-angle-preview");
  let stream = null;
  let send = () => {};

  const stop = () => {
    stopCamera(stream);
    stream = null;
    preview.srcObject = null;
    preview.hidden = true;
    button.textContent = "Làm camera phụ";
    button.setAttribute("aria-pressed", "false");
  };

  button.addEventListener("click", async () => {
    if (stream) return stop();
    try {
      stream = await openCamera("environment");
      preview.srcObject = stream;
      preview.hidden = false;
      await preview.play().catch(() => {});
      button.textContent = "Tắt camera phụ";
      button.setAttribute("aria-pressed", "true");
    } catch (error) {
      showToast(error.message, 4000);
      stop();
    }
  });

  return {
    setSend(fn) { send = fn; },
    /** Bật/tắt nút theo trạng thái máy camera chính (chỉ hiện khi bật Chụp nhiều góc). */
    setAvailable(available) {
      button.hidden = !available;
      if (!available && stream) stop();
    },
    /** Xử lý lệnh "capture"; trả false nếu không phải loại tin này. */
    handle(message) {
      if (message.type !== "capture") return false;
      if (stream && preview.videoWidth) {
        grabFrame(preview, { aspect: message.aspect, maxWidth: MAX_WIDTH, quality: 0.85 })
          .then((blob) => blob.arrayBuffer())
          .then((data) => send({ type: "angle-shot", shot: message.shot, data }))
          .catch(() => {});
      }
      return true;
    },
    stop,
  };
}
