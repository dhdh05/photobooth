// Hiệu ứng phim trên canvas, theo cùng thông số với backend/photobooth/imaging/film/effects.py:
// quầng đỏ quanh vùng sáng, lọt sáng, tối góc, hạt. Làm mờ bằng thu nhỏ rồi phóng to
// (chạy được cả trên Safari cũ không có ctx.filter).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasOf(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function blurred(source, factor) {
  const small = canvasOf(Math.max(1, Math.round(source.width / factor)), Math.max(1, Math.round(source.height / factor)));
  const sctx = small.getContext("2d");
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(source, 0, 0, small.width, small.height);
  const big = canvasOf(source.width, source.height);
  const bctx = big.getContext("2d");
  bctx.imageSmoothingQuality = "high";
  bctx.drawImage(small, 0, 0, big.width, big.height);
  return big;
}

export function halation(ctx, strength) {
  if (strength <= 0) return;
  const { width, height } = ctx.canvas;
  const source = ctx.getImageData(0, 0, width, height).data;
  const glow = new ImageData(width, height);
  for (let i = 0; i < source.length; i += 4) {
    const luma = 0.299 * source[i] + 0.587 * source[i + 1] + 0.114 * source[i + 2];
    const v = luma > 225 ? 255 : Math.max(0, luma - 180) * 5;
    glow.data[i] = v;
    glow.data[i + 1] = v * 0.35;
    glow.data[i + 2] = v * 0.1;
    glow.data[i + 3] = 255;
  }
  const mask = canvasOf(width, height);
  mask.getContext("2d").putImageData(glow, 0, 0);
  drawBlended(ctx, blurred(mask, Math.max(width, height) / 40), "screen", strength);
}

export function lightLeak(ctx, strength, rng) {
  if (strength <= 0) return;
  const { width: w, height: h } = ctx.canvas;
  const leak = canvasOf(w, h);
  const lctx = leak.getContext("2d");
  lctx.fillStyle = "#000";
  lctx.fillRect(0, 0, w, h);
  const x = rng() < 0.5 ? 0 : w;
  for (const [color, rx] of [["rgb(255,90,30)", 0.45], ["rgb(255,170,60)", 0.28]]) {
    const cy = h * (0.2 + rng() * 0.6);
    lctx.fillStyle = color;
    lctx.beginPath();
    lctx.ellipse(x, cy, w * rx, h * 0.7, 0, 0, Math.PI * 2);
    lctx.fill();
  }
  drawBlended(ctx, blurred(leak, 24), "screen", strength);
}

export function vignette(ctx, strength) {
  if (strength <= 0) return;
  const { width: w, height: h } = ctx.canvas;
  const radius = Math.hypot(w, h) / 2;
  const gradient = ctx.createRadialGradient(w / 2, h / 2, radius * 0.35, w / 2, h / 2, radius);
  gradient.addColorStop(0, "rgba(10,6,4,0)");
  gradient.addColorStop(1, `rgba(10,6,4,${Math.min(1, strength * 1.1)})`);
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function grain(ctx, amount, size, rng) {
  if (amount <= 0) return;
  const { width: w, height: h } = ctx.canvas;
  const scale = Math.max(1, (size * Math.max(w, h)) / 1500);
  const noise = canvasOf(Math.max(1, Math.round(w / scale)), Math.max(1, Math.round(h / scale)));
  const nctx = noise.getContext("2d");
  const pixels = nctx.createImageData(noise.width, noise.height);
  const contrast = (18 + 40 * amount) / 74; // nhiễu đều có độ lệch chuẩn ~74, giống bản Python
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = 128 + (rng() * 255 - 128) * contrast;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
    pixels.data[i + 3] = 255;
  }
  nctx.putImageData(pixels, 0, 0);
  const big = canvasOf(w, h);
  const bctx = big.getContext("2d");
  bctx.imageSmoothingEnabled = true;
  bctx.drawImage(noise, 0, 0, w, h);
  drawBlended(ctx, big, "overlay", Math.min(1, 0.2 + amount * 0.5));
}

function drawBlended(ctx, layer, mode, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}
