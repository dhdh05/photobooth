// Màn chụp trên điện thoại: quay video, đếm ngược và chụp đủ số tấm.
// Nhấn giữ "Giữ để hủy" để bỏ lượt: ảnh và video bị bỏ, quay về màn bắt đầu.
// Trả về { shots, videoBlob, mirrorVideo, timelapse } khi xong, hoặc { cancelled: true } khi bị hủy.
// countdown_seconds = 0 là chụp tay: mỗi tấm chờ bấm "Chụp" (trên máy này hoặc trên máy đang xem).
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
import { createAngleCollector } from "../remote/angle-collector.js";
import { createPosePrompter } from "/photobooth/shared/js/extras/pose-prompt.js";
import { preloadGesture } from "/photobooth/shared/js/vision/gesture.js";
import { waitGestureOrButton } from "/photobooth/shared/js/vision/gesture-trigger.js";
import { burnStickers, startStickerOverlay } from "/photobooth/shared/js/vision/face-stickers.js";
import { createStickerPicker } from "/photobooth/shared/js/vision/sticker-picker.js";

const BEEP_FROM_SECOND = 3;
const CANCEL_HOLD_MS = 1500;
const GESTURE_COUNTDOWN = 3; // thấy cử chỉ rồi đếm 3 giây cho cả nhóm kịp tạo dáng
const MANUAL_SECONDS_GUESS = 6; // chụp tay: ước chừng mỗi tấm mất bao lâu, để chia đều ảnh cho video tua nhanh

export async function runShooting({ stream, mirrored }, config, extras = null) {
  const video = document.getElementById("guest-video");
  const countdownEl = document.getElementById("guest-countdown");
  const status = document.getElementById("guest-shooting-status");
  const go = document.getElementById("guest-go");
  const cancel = document.getElementById("guest-cancel");
  const shutter = document.getElementById("guest-shutter");
  const gestureHint = document.getElementById("guest-gesture-hint");
  const gesture = Boolean(extras?.gesture);
  const manual = !gesture && config.countdown_seconds === 0;
  if (gesture) preloadGesture().catch(() => {}); // tải mô hình trong lúc khách chuẩn bị
  const mirrorOutput = mirrored && Boolean(config.mirror_output); // ảnh và video cuối có lật không
  const aborter = new AbortController();
  const prompter = createPosePrompter(document.getElementById("guest-pose-prompt"), extras, config.shots);
  const multiAngle = Boolean(extras?.multi_angle);
  const angles = multiAngle ? createAngleCollector() : null;

  /** Số đếm ngược trên máy này và máy xem; 0 là xóa. */
  const showCount = (value) => {
    countdownEl.textContent = value ? String(value) : "";
    countdownEl.classList.toggle("final", value > 0 && value <= BEEP_FROM_SECOND);
    remoteHost.countdown(value);
  };
  const countFrom = (seconds) => countdown(seconds, (remaining) => {
    showCount(remaining);
    if (remaining <= BEEP_FROM_SECOND) beep();
  }, aborter.signal);
  /** Chờ tới lúc chụp tấm hiện tại: đếm ngược; chụp tay chờ nút Chụp; cử chỉ chờ giơ tay rồi đếm 3 giây. */
  const waitForMoment = gesture
    ? async () => {
      await waitGestureOrButton({ source: video, button: shutter, hint: gestureHint, signal: aborter.signal });
      await countFrom(GESTURE_COUNTDOWN);
    }
    : manual
      ? () => waitForShutter(shutter, aborter.signal)
      : () => countFrom(config.countdown_seconds);

  // Khung live view đúng tỷ lệ khung chuẩn: thấy gì trên màn hình thì ra đúng như vậy trong ảnh.
  video.parentElement.style.aspectRatio = String(config.capture_aspect);
  const stopWatching = watchOrientation(video, document.getElementById("guest-rotate-hint"), config.capture_aspect);
  video.srcObject = stream;
  video.classList.toggle("mirrored", mirrored);
  const stickers = startStickers(extras, video, mirrored);
  showScreen("shooting");
  status.textContent = `Sẵn sàng chụp ${config.shots} tấm`;

  setupSharePanel(Boolean(config.remote_view));
  remoteHost.setStream(stream);
  remoteHost.setState("ready", status.textContent, { mirrored: mirrorOutput, multiAngle }); // máy xem thấy đúng như ảnh sẽ ra
  const stopAngles = angles ? remoteHost.onAngleShot(angles.add) : () => {};
  const stopRemote = remoteHost.onCommand((command) => {
    if (command === "go" && !go.hidden) go.click();
    if (command === "shutter" && !shutter.hidden) shutter.click();
    if (command === "cancel") aborter.abort();
  });
  go.hidden = false;
  await waitForClick(go);
  go.hidden = true;
  hideSharePanel();
  stickers.lockChoice();

  const stopHold = holdToConfirm(cancel, CANCEL_HOLD_MS, () => aborter.abort());
  cancel.hidden = false;
  const releaseWakeLock = await keepScreenOn();
  const recording = startRecording(stream);
  const secondsPerShot = (manual || gesture ? MANUAL_SECONDS_GUESS : config.countdown_seconds) + 2;
  const sampler = config.client_timelapse
    ? startFrameSampler(video, { aspect: config.capture_aspect, mirror: mirrorOutput, durationSeconds: config.shots * secondsPerShot })
    : null;
  const shots = [];
  try {
    for (let shot = 1; shot <= config.shots; shot += 1) {
      status.textContent = `Tấm ${shot}/${config.shots}${manual ? " – bấm Chụp" : ""}`;
      const prompt = prompter.show(shot);
      remoteHost.setState("shooting", status.textContent, { manual: manual || gesture, prompt }); // máy xem có nút Chụp
      await waitForMoment();
      showCount(0);
      if (multiAngle) remoteHost.requestAngles(shot, config.capture_aspect); // camera phụ chụp cùng lúc
      remoteHost.flash();
      flash();
      const frame = await grabFrame(video, { aspect: config.capture_aspect, mirror: mirrorOutput, decorate: stickers.decorate });
      if (aborter.signal.aborted) throw abortError(); // hủy đúng lúc đang chụp: bỏ luôn tấm này
      shots.push(frame);
    }
  } catch (error) {
    stopAngles();
    if (!isAbort(error)) throw error;
    await recording?.stop(); // dừng quay, bỏ video
    await sampler?.stop();
    showToast("Đã hủy lượt chụp");
    return { cancelled: true };
  } finally {
    stickers.stop();
    prompter.hide();
    shutter.hidden = true;
    cancel.hidden = true;
    showCount(0);
    stopRemote();
    remoteHost.setStream(null);
    remoteHost.setState("idle", "", { multiAngle: false });
    stopHold();
    releaseWakeLock();
    stopWatching();
  }

  remoteHost.offerShots(shots); // máy đang xem nhận bộ ảnh để tự làm ảnh riêng (chạy nền)
  status.textContent = "Đang hoàn tất video…";
  const [videoBlob, timelapse, angleShots] = await Promise.all([
    recording ? recording.stop() : null,
    sampler ? sampler.stop() : null,
    angles ? angles.settle(config.shots) : null,
  ]);
  stopAngles();
  return { shots, videoBlob, mirrorVideo: mirrorOutput, timelapse, angles: angleShots };
}

/** Sticker theo khuôn mặt (khi bật): hàng chọn sticker trước khi chụp, vẽ lên live view và lên ảnh. */
function startStickers(extras, video, mirrored) {
  const off = { decorate: null, lockChoice() {}, stop() {} };
  if (!extras?.face_stickers) return off;
  const overlay = document.getElementById("guest-sticker-overlay");
  overlay.classList.toggle("mirrored", mirrored);
  const picker = createStickerPicker(document.getElementById("guest-sticker-picker"));
  const stopOverlay = startStickerOverlay(video, overlay, picker.keys);
  return {
    decorate: (canvas) => burnStickers(canvas, picker.keys()),
    lockChoice: () => picker.hide(), // đang chụp: cất hàng chọn cho gọn
    stop() {
      stopOverlay();
      picker.hide();
    },
  };
}

/** Chụp tay: chờ bấm nút Chụp (máy xem bấm từ xa cũng đi qua nút này). */
function waitForShutter(button, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const listeners = new AbortController();
    const finish = (settle) => {
      listeners.abort();
      button.hidden = true;
      settle();
    };
    button.addEventListener("click", () => finish(resolve), { signal: listeners.signal });
    signal.addEventListener("abort", () => finish(() => reject(abortError())), { signal: listeners.signal });
    button.hidden = false;
  });
}
