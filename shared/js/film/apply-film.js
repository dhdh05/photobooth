// Áp màu phim (và tùy chọn ngày tháng) lên một ảnh ngay trên điện thoại.
//
//   const film = await loadFilm("warm90");
//   const canvas = applyFilm(imageOrCanvas, film, { seed: 3, stamp: new Date(), maxSize: 1600 });

import { applyLut } from "./color-lut.js";
import { dateStamp } from "./date-stamp.js";
import { grain, halation, lightLeak, mulberry32, vignette } from "./effects.js";

export { loadFilm } from "./film-data.js";

export function applyFilm(source, film, { seed = 0, stamp = null, maxSize = null } = {}) {
  const ratio = maxSize ? Math.min(1, maxSize / Math.max(source.width, source.height)) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(source.width * ratio);
  canvas.height = Math.round(source.height * ratio);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  if (film && film.key !== "none") {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    ctx.putImageData(applyLut(pixels, film.table, film.size), 0, 0);
    const rng = mulberry32(seed + 1);
    halation(ctx, film.halation);
    lightLeak(ctx, film.light_leak, rng);
    vignette(ctx, film.vignette);
    grain(ctx, film.grain, film.grain_size, rng);
  }
  if (stamp) dateStamp(ctx, stamp);
  return canvas;
}
