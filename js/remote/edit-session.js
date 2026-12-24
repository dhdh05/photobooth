// Máy xem tự làm photobooth riêng từ bộ ảnh vừa nhận: chọn ảnh → frame + film → lưu.
// Mỗi phiên có giới hạn thời gian; hết giờ thì bỏ phiên và quay lại xem camera.
// Phiên chạy độc lập với máy camera: máy camera vẫn làm ảnh của nó và có thể chụp lượt mới cùng lúc.

import { showToast } from "/photobooth/shared/js/toast.js";
import { guestApi } from "../guest-api.js";
import { runFrame } from "../screens/frame.js";
import { runSave } from "../screens/save.js";
import { runSelect } from "../screens/select.js";

export const EDIT_SECONDS = 5 * 60;
const WARN_SECONDS = 30;
const SAVE_EXIT_SECONDS = 20;

let setup = null; // cấu hình + danh sách frame, tải một lần

function loadSetup() {
  setup ??= Promise.all([guestApi.config(), guestApi.frames()]).then(([config, frames]) => ({ config, frames }));
  return setup;
}

/**
 * Chạy một phiên tự làm ảnh. Trả về khi lưu xong hoặc người dùng thoát.
 * Hết giờ: gọi onExpired (máy xem tải lại trang để dọn sạch màn đang dở) và không bao giờ trả về.
 */
export async function runEditSession(shots, { onExpired }) {
  const { config, frames } = await loadSetup();
  const timer = startDeadline(EDIT_SECONDS, onExpired);
  const shotUrls = shots.map((blob) => URL.createObjectURL(blob));
  try {
    let framed = "back";
    while (framed === "back") {
      const picks = await runSelect(shotUrls, config.picks);
      framed = await runFrame(shotUrls, picks, frames, config.film_presets, Date.now());
    }
    await runSave({ shots: framed.shots ?? shots, videoBlob: null, mirrorVideo: false, sheetBlob: framed.sheetBlob, film: framed.film },
      SAVE_EXIT_SECONDS);
  } finally {
    timer.stop();
    shotUrls.forEach((url) => URL.revokeObjectURL(url));
  }
}

/** Đồng hồ góc màn hình "Còn 4:32"; báo trước 30 giây; hết giờ gọi onExpired. */
function startDeadline(seconds, onExpired) {
  const badge = document.getElementById("edit-timer");
  const end = Date.now() + seconds * 1000;
  let warned = false;
  const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    badge.textContent = `Còn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    badge.classList.toggle("ending", left <= WARN_SECONDS);
    if (left <= WARN_SECONDS && !warned) {
      warned = true;
      showToast("Còn 30 giây, lưu ảnh nhanh nhé!");
    }
    if (left === 0) {
      clearInterval(interval);
      onExpired();
    }
  };
  badge.hidden = false;
  tick();
  const interval = setInterval(tick, 1000);
  return {
    stop() {
      clearInterval(interval);
      badge.hidden = true;
    },
  };
}
