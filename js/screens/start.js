// Màn đầu: khách chọn camera trước hay sau, trang xin quyền camera.

import { unlockAudio } from "/photobooth/shared/js/beep.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { openCamera } from "/photobooth/shared/js/media/camera.js";

export async function runStart(config) {
  // Cùng slogan với màn chờ trên iPad (branding trong config.yaml)
  if (config?.branding) {
    document.getElementById("start-title").textContent = config.branding.title;
    document.getElementById("start-subtitle").textContent = config.branding.subtitle;
  }
  const buttons = [...document.querySelectorAll("[data-screen='start'] [data-facing]")];
  const error = document.getElementById("start-error");
  showScreen("start");

  for (;;) {
    const clicked = await waitForClick(...buttons);
    unlockAudio();
    const facing = clicked.dataset.facing;
    try {
      const stream = await openCamera(facing);
      return { stream, mirrored: facing === "user" };
    } catch (err) {
      error.textContent = err.name === "NotAllowedError" ? "Bạn chưa cho phép dùng camera" : err.message;
    }
  }
}
