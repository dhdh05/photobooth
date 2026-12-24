// Máy xem nhận bộ ảnh từ máy camera và mời người xem tự làm ảnh riêng.
// Chỉ một phiên tự làm ảnh tại một lúc; bộ ảnh đến trong lúc đang làm được giữ lại để làm tiếp.

import { showScreen } from "/photobooth/shared/js/screens.js";
import { showToast } from "/photobooth/shared/js/toast.js";
import { EDIT_SECONDS, runEditSession } from "./edit-session.js";
import { createShotInbox } from "./shot-inbox.js";

const RELOAD_DELAY_MS = 1500;

export function createShotOffer() {
  const box = document.getElementById("viewer-offer");
  const text = document.getElementById("viewer-offer-text");
  const start = document.getElementById("viewer-edit");
  let pending = null; // bộ ảnh mới nhất chưa dùng
  let editing = false;

  relabelSaveScreen();

  const show = (message, canStart) => {
    box.hidden = false;
    start.hidden = !canStart;
    text.textContent = message;
  };
  const offerPending = () => show(
    `Lượt chụp xong, có ${pending.length} ảnh. Bạn tự chọn ảnh, frame, film cho mình nhé (trong ${Math.round(EDIT_SECONDS / 60)} phút).`,
    true,
  );

  const inbox = createShotInbox({
    onProgress(received, total) {
      if (!editing) show(`Đang nhận ảnh ${received}/${total}…`, false);
    },
    onComplete(shots) {
      pending = shots;
      if (editing) showToast("Máy camera vừa có lượt chụp mới, làm xong ảnh này sẽ chọn tiếp được");
      else offerPending();
    },
  });

  start.addEventListener("click", async () => {
    if (!pending || editing) return;
    const shots = pending;
    pending = null;
    editing = true;
    box.hidden = true;
    try {
      await runEditSession(shots, {
        onExpired() {
          showToast("Hết thời gian tự làm ảnh, quay lại xem camera");
          setTimeout(() => location.reload(), RELOAD_DELAY_MS); // dọn sạch các màn đang dở, vào lại phòng cũ
        },
      });
    } catch (error) {
      showToast(error.message, 5000);
    } finally {
      editing = false;
      showScreen("viewer");
      if (pending) offerPending();
    }
  });

  return { handle: (message) => inbox.handle(message) };
}

/** Ở máy xem, nút cuối màn lưu đưa về màn xem camera; không có video để lưu kèm. */
function relabelSaveScreen() {
  document.getElementById("guest-restart").textContent = "Quay lại xem camera";
  document.getElementById("guest-finish").hidden = true;
  document.getElementById("save-hint").textContent =
    "Chọn định dạng cho ảnh ghép frame. Các ảnh gốc được lưu kèm (video chỉ có trên máy camera).";
}
