// Thay nền: tách người khỏi nền (MediaPipe Image Segmenter, chạy trong máy), ghép lên nền mới.
// Nền là ảnh tự vẽ trong /shared/backgrounds (tools/backgrounds), thêm lựa chọn "Làm mờ nền".

import { coverCropBox, loadImage } from "/photobooth/shared/js/frame-composer.js";
import { visionTask } from "./runtime.js";

const BASE = "/photobooth/shared/backgrounds";
export const BLUR = "blur";
const EDGE_SOFTEN_PX = 2;      // làm mềm viền người cho đỡ răng cưa
const BLUR_BACKGROUND_PX = 14;
const SEGMENT_MAX_SIDE = 1024; // tách nền trên bản thu nhỏ cho nhanh; mặt nạ được phóng lại khi ghép

let catalog = null;
const backgroundImages = new Map();
const masks = new WeakMap(); // ảnh → canvas mặt nạ người (tính một lần, đổi nền không phải tính lại)

/** Danh sách nền: [{ key, label, image, thumb }] (đường dẫn đầy đủ), thêm "Làm mờ nền" ở đầu. */
export async function backgroundChoices() {
  catalog ??= fetch(`${BASE}/index.json`).then((r) => r.json()).then((items) => [
    { key: BLUR, label: "Làm mờ nền", thumb: null },
    ...items.map((item) => ({ ...item, image: `${BASE}/${item.image}`, thumb: `${BASE}/${item.thumb}` })),
  ]);
  return catalog;
}

/** Tải sẵn bộ tách nền (gọi sớm khi mở màn chọn frame). */
export function preloadSegmenter() {
  return visionTask("segment");
}

/** Trả về canvas ảnh đã thay nền. key: khóa nền trong backgroundChoices(), hoặc BLUR. */
export async function replaceBackground(image, key) {
  const mask = await personMask(image);
  const width = image.naturalWidth ?? image.width;
  const height = image.naturalHeight ?? image.height;
  const out = createCanvas(width, height);
  const ctx = out.getContext("2d");

  if (key === BLUR) {
    ctx.filter = `blur(${BLUR_BACKGROUND_PX}px)`;
    ctx.drawImage(image, 0, 0, width, height);
    ctx.filter = "none";
  } else {
    const background = await backgroundImage(key);
    const { sx, sy, sw, sh } = coverCropBox(background.width, background.height, width, height);
    ctx.drawImage(background, sx, sy, sw, sh, 0, 0, width, height);
  }

  // Lớp người: ảnh gốc, chỉ giữ chỗ mặt nạ là người
  const person = createCanvas(width, height);
  const pctx = person.getContext("2d");
  pctx.drawImage(image, 0, 0, width, height);
  pctx.globalCompositeOperation = "destination-in";
  pctx.filter = `blur(${EDGE_SOFTEN_PX}px)`;
  pctx.drawImage(mask, 0, 0, width, height);
  ctx.drawImage(person, 0, 0);
  return out;
}

async function personMask(image) {
  if (masks.has(image)) return masks.get(image);
  const segmenter = await visionTask("segment");
  const result = segmenter.segment(downscale(image, SEGMENT_MAX_SIDE));
  const confidence = result.confidenceMasks?.[0];
  if (!confidence) throw new Error("Không tách được người khỏi nền");
  try {
    const canvas = maskToCanvas(confidence.getAsFloat32Array(), confidence.width, confidence.height);
    masks.set(image, canvas);
    return canvas;
  } finally {
    result.close?.();
  }
}

/** Độ tin cậy 0..1 của từng điểm ảnh → canvas trắng có kênh alpha (dùng làm mặt nạ). */
export function maskToCanvas(values, width, height) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const data = ctx.createImageData(width, height);
  for (let i = 0; i < values.length; i += 1) {
    // Kéo giãn quanh 0.5 cho viền gọn mà vẫn mềm
    const alpha = Math.min(1, Math.max(0, (values[i] - 0.3) / 0.4));
    data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = 255;
    data.data[i * 4 + 3] = Math.round(alpha * 255);
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

async function backgroundImage(key) {
  if (!backgroundImages.has(key)) {
    const choice = (await backgroundChoices()).find((item) => item.key === key);
    if (!choice?.image) throw new Error("Không có nền này");
    backgroundImages.set(key, loadImage(choice.image));
  }
  return backgroundImages.get(key);
}

function downscale(image, maxSide) {
  const width = image.naturalWidth ?? image.width;
  const height = image.naturalHeight ?? image.height;
  const ratio = Math.min(1, maxSide / Math.max(width, height));
  if (ratio === 1) return image;
  const canvas = createCanvas(Math.round(width * ratio), Math.round(height * ratio));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
