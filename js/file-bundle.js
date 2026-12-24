// Gom bộ file để lưu: ảnh ghép (JPG hoặc PDF), 9 ảnh gốc, video timelapse MP4,
// và khi Chụp nhiều góc: ảnh của các camera phụ + video xoay quanh khoảnh khắc.

import { loadFilm } from "/photobooth/shared/js/film/apply-film.js";
import { guestApi } from "./guest-api.js";
import { canEncodeTimelapse, encodeTimelapse } from "./timelapse/encoder.js";
import { jpegToPdf } from "./pdf.js";
import { canMakeBulletTime, encodeBulletTime } from "./remote/bullet-time.js";

export async function prepareFiles({
  shots, videoBlob, mirrorVideo, sheetBlob, format, film = "none", timelapse = null, angles = null, onProgress = () => {},
}) {
  const files = [await sheetFile(sheetBlob, format)];
  shots.forEach((blob, i) => {
    files.push(new File([blob], `anh_${String(i + 1).padStart(2, "0")}.jpg`, { type: "image/jpeg" }));
  });
  if (videoBlob || timelapse) {
    const video = await videoFile(videoBlob, mirrorVideo, film, timelapse, onProgress);
    if (video) files.push(video);
  }
  if (angles?.byShot?.size) files.push(...(await angleFiles(shots, angles)));
  return files;
}

async function sheetFile(sheetBlob, format) {
  if (format === "pdf") {
    return new File([await jpegToPdf(sheetBlob)], "photobooth.pdf", { type: "application/pdf" });
  }
  return new File([sheetBlob], "photobooth.jpg", { type: "image/jpeg" });
}

let processedVideo = null; // xử lý một lần, dùng lại cho cả JPG và PDF

function videoFile(blob, mirror, film, timelapse, onProgress) {
  const mp4File = (mp4) => new File([mp4], "photobooth.mp4", { type: "video/mp4" });
  if (timelapse && canEncodeTimelapse()) {
    // Bản cài lên điện thoại: tự làm video tua nhanh, không cần máy chủ
    processedVideo ??= (film === "none" ? Promise.resolve(null) : loadFilm(film))
      .then((filmData) => encodeTimelapse(timelapse, { film: filmData, onProgress }))
      .then(mp4File)
      .catch(() => (blob ? originalVideo(blob) : null));
  } else if (blob) {
    processedVideo ??= guestApi
      .processVideo(blob, mirror, film)
      .then(mp4File)
      // Máy chủ lỗi hoặc thiếu ffmpeg: vẫn lưu video gốc (tốc độ thật, không lật).
      .catch(() => originalVideo(blob));
  } else {
    processedVideo ??= Promise.resolve(null);
  }
  return processedVideo;
}

function originalVideo(blob) {
  const isMp4 = blob.type.includes("mp4");
  return new File([blob], isMp4 ? "photobooth.mp4" : "photobooth.webm", { type: isMp4 ? "video/mp4" : "video/webm" });
}

let processedAngles = null; // làm video xoay một lần, dùng lại cho cả JPG và PDF

function angleFiles(shots, angles) {
  processedAngles ??= (async () => {
    const files = [];
    for (const [shot, views] of angles.byShot) {
      views.forEach((blob, i) => {
        files.push(new File([blob], `goc_${String(shot).padStart(2, "0")}_may${i + 2}.jpg`, { type: "image/jpeg" }));
      });
    }
    if (canMakeBulletTime()) {
      const video = await encodeBulletTime(shots, angles).catch(() => null);
      if (video) files.unshift(new File([video], "xoay_nhieu_goc.mp4", { type: "video/mp4" }));
    }
    return files;
  })();
  return processedAngles;
}

export function resetVideoCache() {
  processedVideo = null;
  processedAngles = null;
}
