// Điều phối các màn hình trên điện thoại khách.

import { stopCamera } from "/photobooth/shared/js/media/camera.js";
import { resetVideoCache } from "./file-bundle.js";
import { guestApi } from "./guest-api.js";
import { runFrame } from "./screens/frame.js";
import { runSave } from "./screens/save.js";
import { runSelect } from "./screens/select.js";
import { runShooting } from "./screens/shooting.js";
import { runThanks } from "./screens/thanks.js";
import { runStart } from "./screens/start.js";
import { runViewer } from "./remote/viewer.js";
import { localExtrasStore } from "/photobooth/shared/js/extras/store.js";

async function runOneSession(config, frames) {
  const camera = await runStart(config);
  const extras = await localExtrasStore.load();
  let result;
  try {
    result = await runShooting(camera, { ...config, countdown_seconds: camera.countdownSeconds ?? config.countdown_seconds }, extras);
  } finally {
    stopCamera(camera.stream);
  }
  if (result.cancelled) return; // bấm nhầm: quay lại màn bắt đầu

  resetVideoCache();
  const shotUrls = result.shots.map((blob) => URL.createObjectURL(blob));
  const sessionKey = Date.now(); // để màn chọn frame nhớ màu phim trong cùng một lượt
  try {
    let framed = "back";
    while (framed === "back") {
      const picks = await runSelect(shotUrls, config.picks);
      framed = await runFrame(shotUrls, picks, frames, config.film_presets, sessionKey);
    }
    const save = { ...result, sheetBlob: framed.sheetBlob, film: framed.film, shots: framed.shots ?? result.shots };
    const next = await runSave(save, config.guest_exit_seconds);
    if (next === "finish") await runThanks();
  } finally {
    shotUrls.forEach((url) => URL.revokeObjectURL(url));
  }
}

async function main() {
  const viewCode = new URLSearchParams(location.search).get("view");
  if (viewCode !== null) return runViewer(viewCode); // máy xem camera từ xa (link trong mã QR)
  const [config, frames] = await Promise.all([guestApi.config(), guestApi.frames()]);
  for (;;) await runOneSession(config, frames);
}

main().catch((error) => {
  const message = document.createElement("p");
  message.className = "error";
  message.textContent = error.message;
  document.body.replaceChildren(message);
});
