// Ghép ảnh vào frame bằng canvas, ngay trên điện thoại khách.
// Thuật toán giống hệt backend/photobooth/imaging/*.py để ảnh ra giống nhau.

import { drawFortune } from "./extras/fortune-ribbon.js";

const CUT_MARK_LENGTH = 20;
const CUT_MARK_COLOR = "#9A9A9A";

export function coverCropBox(srcW, srcH, dstW, dstH) {
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const cropW = Math.round(srcH * dstRatio);
    const left = Math.floor((srcW - cropW) / 2);
    return { sx: left, sy: 0, sw: cropW, sh: srcH };
  }
  const cropH = Math.round(srcW / dstRatio);
  const top = Math.floor((srcH - cropH) / 2);
  return { sx: 0, sy: top, sw: srcW, sh: cropH };
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Không tải được ảnh ${src}`));
    image.src = src;
  });
}

/**
 * Trả về canvas kích thước tờ (vd 1200×1800) đã ghép xong.
 * fortunes: câu chúc cho từng bản dải (Tính năng thêm); thiếu thì lặp lại, rỗng thì không vẽ.
 * Gọi loadFortuneFont() trước để chữ đúng font.
 */
export function composeSheet(spec, photos, decorImage, { fortunes = [] } = {}) {
  const strip = composeStrip(spec, photos, decorImage);
  const [sheetW, sheetH] = spec.sheet;
  const [stripW] = spec.strip;

  const sheet = createCanvas(sheetW, sheetH);
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = spec.background;
  ctx.fillRect(0, 0, sheetW, sheetH);
  for (let copy = 0; copy < spec.copies; copy += 1) {
    // Frame khổ ngang đã có lời chúc vẽ sẵn: chỉ dải dọc mới chèn dải câu chúc
    const fortune = fortunes.length && strip.height > strip.width ? fortunes[copy % fortunes.length] : null;
    ctx.drawImage(fortune ? withFortune(strip, fortune) : strip, copy * stripW, 0);
  }
  if (spec.cut_marks && spec.copies > 1) drawCutMarks(ctx, stripW, spec.copies, sheetH);
  return sheet;
}

function composeStrip(spec, photos, decorImage) {
  if (photos.length !== spec.slots.length) {
    throw new Error(`Frame cần ${spec.slots.length} ảnh`);
  }
  const [stripW, stripH] = spec.strip;
  const canvas = createCanvas(stripW, stripH);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = spec.background;
  ctx.fillRect(0, 0, stripW, stripH);
  ctx.imageSmoothingQuality = "high";

  spec.slots.forEach((slot, i) => {
    const photo = photos[i];
    const { sx, sy, sw, sh } = coverCropBox(photo.width, photo.height, slot.w, slot.h);
    ctx.drawImage(photo, sx, sy, sw, sh, slot.x, slot.y, slot.w, slot.h);
  });
  if (decorImage) ctx.drawImage(decorImage, 0, 0, stripW, stripH);
  return canvas;
}

function withFortune(strip, fortune) {
  const copy = createCanvas(strip.width, strip.height);
  const ctx = copy.getContext("2d");
  ctx.drawImage(strip, 0, 0);
  drawFortune(ctx, strip.width, strip.height, fortune);
  return copy;
}

function drawCutMarks(ctx, stripW, copies, height) {
  ctx.strokeStyle = CUT_MARK_COLOR;
  ctx.lineWidth = 2;
  for (let copy = 1; copy < copies; copy += 1) {
    const x = copy * stripW;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CUT_MARK_LENGTH);
    ctx.moveTo(x, height - CUT_MARK_LENGTH);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
}

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function canvasToJpeg(canvas, quality = 0.92) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}
