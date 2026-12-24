// Màn xem trực tiếp trên máy xem: hình, số đếm ngược, trạng thái, các nút điều khiển từ xa và nút "Lật ngang".

import { flash } from "/photobooth/shared/js/flash.js";

const FLIP_KEY = "photobooth.viewer-flip"; // người xem tự lật thêm, nhớ trên máy này
const FINAL_SECONDS = 3;
const PHASE_TEXT = {
  idle: "Máy camera đang chọn ảnh hoặc chưa bật camera…",
  ready: "Máy camera đã sẵn sàng",
  shooting: "Đang chụp",
};

export function createLiveView() {
  const el = (id) => document.getElementById(id);
  const root = el("viewer-live");
  const video = el("viewer-video");
  const count = el("viewer-countdown");
  const status = el("viewer-status");
  const prompt = el("viewer-prompt");
  const buttons = { go: el("viewer-go"), shutter: el("viewer-shutter"), cancel: el("viewer-cancel") };
  const flip = el("viewer-flip");
  let cameraMirrored = false;

  const applyMirror = () => {
    video.classList.toggle("mirrored", cameraMirrored !== userFlip());
    flip.setAttribute("aria-pressed", String(userFlip()));
  };
  flip.addEventListener("click", () => {
    try { localStorage.setItem(FLIP_KEY, userFlip() ? "0" : "1"); } catch { /* chặn lưu: chỉ lật lần này */ }
    applyMirror();
  });

  return {
    /** Hiện màn xem; các nút gửi lệnh tương ứng qua send. */
    show(send) {
      for (const [command, button] of Object.entries(buttons)) button.onclick = () => send({ type: command });
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
      video.srcObject = null;
    },
    setStream(stream) {
      video.srcObject = stream;
      video.play().catch(() => {});
    },
    /** Xử lý tin trạng thái/đếm ngược/flash; trả false nếu không phải loại tin này. */
    handle(message) {
      switch (message.type) {
        case "state":
          status.textContent = message.text || PHASE_TEXT[message.phase] || "";
          cameraMirrored = Boolean(message.mirrored);
          applyMirror();
          buttons.go.hidden = message.phase !== "ready";
          buttons.cancel.hidden = message.phase !== "shooting";
          buttons.shutter.hidden = !(message.phase === "shooting" && message.manual);
          prompt.textContent = message.prompt ?? "";
          prompt.hidden = !message.prompt;
          if (message.phase === "idle") video.srcObject = null;
          return true;
        case "countdown":
          count.textContent = message.value ? String(message.value) : "";
          count.classList.toggle("final", message.value > 0 && message.value <= FINAL_SECONDS);
          return true;
        case "flash":
          flash();
          return true;
        default:
          return false;
      }
    },
  };
}

function userFlip() {
  try { return localStorage.getItem(FLIP_KEY) === "1"; } catch { return false; }
}
