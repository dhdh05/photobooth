// Màn lưu: chọn JPG hoặc PDF cho ảnh ghép, lưu cả bộ vào máy, hoặc gửi đi in.
//
// iPhone chỉ cho mở bảng chia sẻ ngay sau lần chạm, nên mọi file được chuẩn bị
// sẵn trước; nút "Lưu vào máy" chỉ bật khi file đã sẵn sàng.
//
// Sau khi lưu hoặc gửi in, trang tự kết thúc sau một lúc (đếm ngược hiện trên màn hình).
// Trả về "restart" (chụp lượt mới) hoặc "finish" (kết thúc).

import { autoReturn } from "/photobooth/shared/js/auto-return.js";
import { followPrintJob } from "/photobooth/shared/js/print-status.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { guestApi } from "../guest-api.js";
import { prepareFiles } from "../file-bundle.js";
import { saveFiles } from "../share.js";

export async function runSave({ shots, videoBlob, mirrorVideo, sheetBlob, film = "none", timelapse = null, angles = null }, exitSeconds) {
  const saveButton = document.getElementById("guest-save");
  const printButton = document.getElementById("guest-print");
  const restart = document.getElementById("guest-restart");
  const finish = document.getElementById("guest-finish");
  const exitLabel = document.getElementById("guest-exit-label");
  const status = document.getElementById("guest-save-status");
  const fallback = document.getElementById("guest-fallback");
  const formatInputs = [...document.querySelectorAll("input[name='format']")];

  const bundles = {};
  const ready = {};
  const prepare = (format) => {
    const onProgress = (percent) => {
      if (!ready[selectedFormat()]) status.textContent = `Đang làm video tua nhanh… ${percent}%`;
    };
    bundles[format] ??= prepareFiles({ shots, videoBlob, mirrorVideo, sheetBlob, format, film, timelapse, angles, onProgress }).then((files) => {
      ready[format] = files;
      return files;
    });
    return bundles[format];
  };
  const refreshSaveButton = async () => {
    const format = selectedFormat();
    saveButton.disabled = !ready[format];
    status.textContent = ready[format] ? "" : "Đang chuẩn bị file…";
    await prepare(format);
    if (format === selectedFormat()) {
      saveButton.disabled = false;
      status.textContent = "";
    }
  };

  status.textContent = "";
  fallback.innerHTML = "";
  printButton.disabled = false;
  formatInputs.forEach((input) => input.addEventListener("change", refreshSaveButton));
  showScreen("save");
  refreshSaveButton();

  const exitTimer = createExitTimer(exitSeconds, exitLabel);
  try {
    for (;;) {
      const clicked = await Promise.race([waitForClick(saveButton, printButton, restart, finish), exitTimer.expired()]);
      if (clicked === restart) return "restart";
      if (clicked === finish || clicked === "timeout") return "finish";

      exitTimer.pause(); // đang mở bảng chia sẻ hoặc đang gửi in: không đếm
      if (clicked === saveButton) await save(ready[selectedFormat()], status, fallback);
      if (clicked === printButton) await sendToPrint(sheetBlob, printButton, status);
      exitTimer.start();
    }
  } finally {
    exitTimer.pause();
    formatInputs.forEach((input) => input.removeEventListener("change", refreshSaveButton));
  }
}

/** Đếm ngược tự kết thúc, bắt đầu sau lần lưu hoặc gửi in đầu tiên. */
function createExitTimer(seconds, label) {
  let controller = null;
  let notify = null;
  const expiredPromise = new Promise((resolve) => (notify = resolve));

  return {
    start() {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      autoReturn(seconds, label, current.signal, (left) => `Tự kết thúc sau ${left} giây`).then(() => {
        if (!current.signal.aborted) notify("timeout");
      });
    },
    pause() {
      controller?.abort();
      controller = null;
    },
    expired: () => expiredPromise,
  };
}

async function save(files, status, fallback) {
  if (!files) return;
  const outcome = await saveFiles(files, fallback);
  status.textContent = outcome === "links" ? "Bấm từng link bên dưới để tải về" : "";
}

async function sendToPrint(sheetBlob, button, status) {
  button.disabled = true;
  try {
    const job = await guestApi.submitPrint(sheetBlob);
    followPrintJob(job.id, status);
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
}

function selectedFormat() {
  return document.querySelector("input[name='format']:checked").value;
}
