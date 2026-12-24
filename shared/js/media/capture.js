// Chụp một khung hình từ <video> ra JPEG, cắt giữa về khung chuẩn (vd 3:2).
// mirror = true: lật ngang, để ảnh giống hệt hình khách thấy lúc chụp bằng camera trước.
// decorate(canvas): vẽ thêm lên ảnh trước khi nén (vd sticker theo khuôn mặt).

import { coverCropBox } from "/photobooth/shared/js/frame-composer.js";

export async function grabFrame(video, { aspect = null, mirror = false, quality = 0.92, maxWidth = null, decorate = null } = {}) {
  const box = aspect
    ? coverCropBox(video.videoWidth, video.videoHeight, aspect, 1)
    : { sx: 0, sy: 0, sw: video.videoWidth, sh: video.videoHeight };
  const scale = maxWidth && box.sw > maxWidth ? maxWidth / box.sw : 1;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.sw * scale);
  canvas.height = Math.round(box.sh * scale);
  const ctx = canvas.getContext("2d");
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, box.sx, box.sy, box.sw, box.sh, 0, 0, canvas.width, canvas.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (decorate) {
    try { await decorate(canvas); } catch { /* trang trí hỏng: vẫn giữ ảnh gốc */ }
  }
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}
