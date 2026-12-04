// Ghép các ảnh đã lấy thưa thành video MP4 tua nhanh ngay trên điện thoại:
// bộ mã hóa H.264 có sẵn của trình duyệt (WebCodecs) + thư viện mp4-muxer (MIT) để đóng gói MP4.
// Có màu phim: áp cùng bảng màu với ảnh (bỏ hạt cho nhanh).

import { ArrayBufferTarget, Muxer } from "/photobooth/vendor/mp4-muxer.mjs";
import { applyLut } from "/photobooth/shared/js/film/color-lut.js";
import { vignette } from "/photobooth/shared/js/film/effects.js";

const FPS = 25;
const CODECS = ["avc1.42E01F", "avc1.4D401F", "avc1.640028"];
const MAX_QUEUE = 8;

export function canEncodeTimelapse() {
  return typeof window.VideoEncoder === "function" && typeof window.VideoFrame === "function";
}

export async function encodeTimelapse({ frames, width, height }, { film = null, onProgress = () => {} } = {}) {
  if (!canEncodeTimelapse() || frames.length < 2) throw new Error("Điện thoại không hỗ trợ tự làm video");
  const config = await supportedConfig(width, height);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: "avc", width, height }, fastStart: "in-memory" });
  let failure = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => (failure = error),
  });
  encoder.configure(config);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: Boolean(film) });
  const frameUs = 1_000_000 / FPS;

  for (const [index, blob] of frames.entries()) {
    if (failure) throw failure;
    const bitmap = await createImageBitmap(blob);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    if (film && film.key !== "none") {
      ctx.putImageData(applyLut(ctx.getImageData(0, 0, width, height), film.table, film.size), 0, 0);
      vignette(ctx, film.vignette);
    }
    const frame = new VideoFrame(canvas, { timestamp: Math.round(index * frameUs), duration: Math.round(frameUs) });
    encoder.encode(frame, { keyFrame: index % (FPS * 2) === 0 });
    frame.close();
    while (encoder.encodeQueueSize > MAX_QUEUE) await new Promise((resolve) => setTimeout(resolve, 5));
    if (index % 10 === 0) onProgress(Math.round((index / frames.length) * 100));
  }
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  muxer.finalize();
  onProgress(100);
  return new Blob([target.buffer], { type: "video/mp4" });
}

async function supportedConfig(width, height) {
  for (const codec of CODECS) {
    const config = { codec, width, height, bitrate: 3_000_000, framerate: FPS, avc: { format: "avc" } };
    try {
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
    } catch {
      // thử mã khác
    }
  }
  throw new Error("Không có bộ mã hóa H.264");
}
