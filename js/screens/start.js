// Màn đầu: khách chọn camera trước hay sau, trang xin quyền camera.

import { unlockAudio } from "/photobooth/shared/js/beep.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { openCamera } from "/photobooth/shared/js/media/camera.js";
import { openExtrasPanel } from "/photobooth/shared/js/extras/panel.js";
import { localExtrasStore } from "/photobooth/shared/js/extras/store.js";

const MANUAL = 0; // chụp tay: không đếm ngược, bấm nút Chụp cho từng tấm
const COUNTDOWN_CHOICES = [MANUAL, 5, 8, 10];
const STORAGE_KEY = "photobooth.countdown";

export async function runStart(config) {
  // Cùng slogan với màn chờ trên iPad (branding trong config.yaml)
  if (config?.branding) {
    document.getElementById("start-title").textContent = config.branding.title;
    document.getElementById("start-subtitle").textContent = config.branding.subtitle;
  }
  document.getElementById("remote-view-link").hidden = !config?.remote_view; // bản cài lên điện thoại: xem cam máy khác
  document.getElementById("guest-extras").onclick = () => openExtrasPanel(localExtrasStore, "guest");
  const countdown = renderCountdownPicker(config);
  const buttons = [...document.querySelectorAll("[data-screen='start'] [data-facing]")];
  const error = document.getElementById("start-error");
  showScreen("start");

  for (;;) {
    const clicked = await waitForClick(...buttons);
    unlockAudio();
    const facing = clicked.dataset.facing;
    try {
      const stream = await openCamera(facing);
      // Hỏi lại camera thật sự được mở (có máy bỏ qua yêu cầu camera sau), không tin vào nút đã bấm.
      const actual = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
      const mirrored = actual ? actual === "user" : facing === "user";
      return { stream, mirrored, countdownSeconds: countdown.value };
    } catch (err) {
      error.textContent = err.name === "NotAllowedError" ? "Bạn chưa cho phép dùng camera" : err.message;
    }
  }
}

// Chọn thời gian đếm ngược mỗi tấm; nhớ lựa chọn cho lần sau trên cùng điện thoại.
function renderCountdownPicker(config) {
  const container = document.getElementById("countdown-options");
  const state = { value: remembered() ?? config?.countdown_seconds ?? 10 };
  const shots = config?.shots ?? 9;
  const hint = document.getElementById("start-hint");
  const choices = [...new Set([...COUNTDOWN_CHOICES, state.value])].sort((a, b) => a - b);

  const refresh = () => {
    container.querySelectorAll("button").forEach((b) => {
      const active = Number(b.dataset.seconds) === state.value;
      b.classList.toggle("active", active);
      b.setAttribute("aria-checked", String(active));
    });
    const saved = `Video lúc chụp, ${shots} ảnh và ảnh ghép frame sẽ được lưu vào máy bạn.`;
    if (state.value === MANUAL) {
      hint.textContent = `Chụp ${shots} tấm, mỗi tấm bấm nút Chụp (trên máy này hoặc máy đang xem camera). ${saved}`;
      return;
    }
    const total = shots * (state.value + 2); // +2 giây mỗi tấm cho lúc chụp và xem lại
    const duration = total < 60 ? `${total} giây` : `${Math.round(total / 6) / 10} phút`;
    hint.textContent = `Chụp ${shots} tấm, cả lượt khoảng ${duration}. ${saved}`;
  };
  container.replaceChildren(...choices.map((seconds) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "radio");
    button.dataset.seconds = String(seconds);
    button.textContent = seconds === MANUAL ? "Chụp tay" : `${seconds} giây`;
    button.addEventListener("click", () => {
      state.value = seconds;
      try { localStorage.setItem(STORAGE_KEY, String(seconds)); } catch { /* chế độ riêng tư: bỏ qua */ }
      refresh();
    });
    return button;
  }));
  refresh();
  return state;
}

function remembered() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw === "") return null; // Number(null) = 0 sẽ nhầm thành chụp tay
    const value = Number(raw);
    return COUNTDOWN_CHOICES.includes(value) ? value : null;
  } catch {
    return null;
  }
}
