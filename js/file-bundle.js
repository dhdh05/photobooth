// Gom bộ file để lưu: ảnh ghép (JPG hoặc PDF), 9 ảnh gốc, video timelapse MP4.

import { loadFilm } from "/photobooth/shared/js/film/apply-film.js";
import { guestApi } from "./guest-api.js";
import { canEncodeTimelapse, encodeTimelapse } from "./timelapse/encoder.js";
import { jpegToPdf } from "./pdf.js";

export async function prepareFiles({
  shots, videoBlob, mirrorVideo, sheetBlob, format, film = "none", timelapse = null, onProgress = () => {},
}) {
  const files = [await sheetFile(sheetBlob, format)];
  shots.forEach((blob, i) => {
    files.push(new File([blob], `anh_${String(i + 1).padStart(2, "0")}.jpg`, { type: "image/jpeg" }));
  });
  if (videoBlob || timelapse) {
    const video = await videoFile(videoBlob, mirrorVideo, film, timelapse, onProgress);
    if (video) files.push(video);
  }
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

export function resetVideoCache() {
  processedVideo = null;
}
