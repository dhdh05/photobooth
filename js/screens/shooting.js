// Màn chụp trên điện thoại: quay video, đếm ngược và chụp đủ số tấm.
// Nhấn giữ "Giữ để hủy" để bỏ lượt: ảnh và video bị bỏ, quay về màn bắt đầu.
// Trả về { shots, videoBlob, mirrorVideo, timelapse } khi xong, hoặc { cancelled: true } khi bị hủy.
// Nếu đã bật "Cho máy khác xem", hình và số đếm ngược được gửi sang máy xem; máy xem có thể bấm bắt đầu hoặc hủy.
// timelapse: ảnh lấy thưa để điện thoại tự làm video tua nhanh (chỉ bản cài lên điện thoại, config.client_timelapse).

import { beep } from "/photobooth/shared/js/beep.js";
import { flash } from "/photobooth/shared/js/flash.js";
import { holdToConfirm } from "/photobooth/shared/js/hold-button.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { abortError, countdown, isAbort } from "/photobooth/shared/js/timing.js";
import { showToast } from "/photobooth/shared/js/toast.js";
import { grabFrame } from "/photobooth/shared/js/media/capture.js";
import { watchOrientation } from "/photobooth/shared/js/media/orientation-hint.js";
import { keepScreenOn } from "/photobooth/shared/js/media/wake-lock.js";
import { startRecording } from "../recorder.js";
import { startFrameSampler } from "../timelapse/sampler.js";
import { remoteHost } from "../remote/host.js";
import { hideSharePanel, setupSharePanel } from "../remote/share-panel.js";

const BEEP_FROM_SECOND = 3;
const CANCEL_HOLD_MS = 1500;

export async function runShooting({ stream, mirrored }, config) {
  const video = document.getElementById("guest-video");
  const countdownEl = document.getElementById("guest-countdown");
  const status = document.getElementById("guest-shooting-status");
  const go = document.getElementById("guest-go");
  const cancel = document.getElementById("guest-cancel");

  // Khung live view đúng tỷ lệ khung chuẩn: thấy gì trên màn hình thì ra đúng như vậy trong ảnh.
  video.parentElement.style.aspectRatio = String(config.capture_aspect);
  const stopWatching = watchOrientation(video, document.getElementById("guest-rotate-hint"), config.capture_aspect);
  video.srcObject = stream;
  video.classList.toggle("mirrored", mirrored);
  showScreen("shooting");
  status.textContent = `Sẵn sàng chụp ${config.shots} tấm`;
  setupSharePanel(Boolean(config.remote_view));
  remoteHost.setStream(stream);
  // Máy xem thấy đúng như ảnh sẽ ra: chỉ lật khi ảnh cuối cũng lật (camera trước + mirror_output).
  remoteHost.setState("ready", status.textContent, mirrored && Boolean(config.mirror_output));
  const aborter = new AbortController();
  const stopRemote = remoteHost.onCommand((command) => {
    if (command === "go" && !go.hidden) go.click();
    if (command === "cancel") aborter.abort();
  });
  go.hidden = false;
  await waitForClick(go);
  go.hidden = true;
  hideSharePanel();

  const stopHold = holdToConfirm(cancel, CANCEL_HOLD_MS, () => aborter.abort());
  cancel.hidden = false;
  const releaseWakeLock = await keepScreenOn();
  const recording = startRecording(stream);
  const sampler = config.client_timelapse
    ? startFrameSampler(video, {
      aspect: config.capture_aspect,
      mirror: mirrored && config.mirror_output,
      durationSeconds: config.shots * (config.countdown_seconds + 2),
    })
    : null;
  const shots = [];
  try {
    for (let shot = 1; shot <= config.shots; shot += 1) {
      status.textContent = `Tấm ${shot}/${config.shots}`;
      remoteHost.setState("shooting", status.textContent);
      await countdown(config.countdown_seconds, (remaining) => {
        countdownEl.textContent = String(remaining);
        remoteHost.countdown(remaining);
        countdownEl.classList.toggle("final", remaining <= BEEP_FROM_SECOND);
        if (remaining <= BEEP_FROM_SECOND) beep();
      }, aborter.signal);
      countdownEl.textContent = "";
      countdownEl.classList.remove("final");
      remoteHost.countdown(0);
      remoteHost.flash();
      flash();
      const frame = await grabFrame(video, { aspect: config.capture_aspect, mirror: mirrored && config.mirror_output });
      if (aborter.signal.aborted) throw abortError(); // hủy đúng lúc đang chụp: bỏ luôn tấm này
      shots.push(frame);
    }
  } catch (error) {
    if (!isAbort(error)) throw error;
    await recording?.stop(); // dừng quay, bỏ video
    await sampler?.stop();
    showToast("Đã hủy lượt chụp");
    return { cancelled: true };
  } finally {
    stopRemote();
    remoteHost.countdown(0);
    remoteHost.setStream(null);
    remoteHost.setState("idle");
    stopHold();
    cancel.hidden = true;
    countdownEl.textContent = "";
    countdownEl.classList.remove("final");
    releaseWakeLock();
    stopWatching();
  }

  status.textContent = "Đang hoàn tất video…";
  const [videoBlob, timelapse] = await Promise.all([recording ? recording.stop() : null, sampler ? sampler.stop() : null]);
  return { shots, videoBlob, mirrorVideo: mirrored && config.mirror_output, timelapse };
}
