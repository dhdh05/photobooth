// Sticker theo khuôn mặt, vẽ lên ẢNH ĐÃ CHỤP ở màn chọn frame (không chạy trong lúc chụp cho khỏi giật máy).
// Mỗi ảnh chỉ dò mặt một lần; đổi sticker hay đổi nền chỉ vẽ lại.

import { drawStickers } from "./stickers.js";
import { visionTask } from "./runtime.js";

const DETECT_MAX_SIDE = 1280; // dò mặt trên bản thu nhỏ; tọa độ mặt là tỉ lệ 0..1 nên dùng được cho ảnh to
const faces = new WeakMap();  // ảnh gốc → Promise<landmarks[]>

/** Tải sẵn bộ dò mặt (gọi khi mở màn chọn frame). */
export function preloadFaces() {
  return visionTask("faceImage");
}

/**
 * Vẽ sticker lên ảnh. source: ảnh gốc (để dò mặt, có lưu đệm); target: ảnh sẽ vẽ lên (có thể là bản đã thay nền,
 * cùng kích thước). Trả về canvas mới, không sửa ảnh truyền vào. Không có mặt nào thì trả bản sao nguyên vẹn.
 */
export async function applyStickers(source, keys, target = source) {
  const width = target.naturalWidth ?? target.width;
  const height = target.naturalHeight ?? target.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(target, 0, 0, width, height);
  if (keys.length) drawStickers(ctx, await landmarksOf(source), keys, width, height);
  return canvas;
}

function landmarksOf(image) {
  if (!faces.has(image)) {
    const promise = visionTask("faceImage").then((landmarker) => landmarker.detect(downscale(image)).faceLandmarks ?? []);
    promise.catch(() => faces.delete(image)); // lỗi: lần sau thử lại
    faces.set(image, promise);
  }
  return faces.get(image);
}

function downscale(image) {
  const width = image.naturalWidth ?? image.width;
  const height = image.naturalHeight ?? image.height;
  const ratio = Math.min(1, DETECT_MAX_SIDE / Math.max(width, height));
  if (ratio === 1) return image;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
