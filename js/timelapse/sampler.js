// Lấy thưa ảnh từ camera trong lúc chụp để điện thoại tự làm video tua nhanh (bản cài lên điện thoại,
// không có máy chủ chạy ffmpeg). Ảnh nhỏ 720 px, cắt đúng khung chuẩn, lật gương như ảnh.

const TARGET_FRAMES = 625;      // 25 giây ở 25 khung/giây
const MIN_INTERVAL_MS = 100;    // không lấy dày hơn 10 ảnh/giây cho đỡ nặng máy
const MAX_FRAMES = 900;
const WIDTH = 720;

export function startFrameSampler(video, { aspect, mirror, durationSeconds }) {
  const width = WIDTH;
  const height = Math.round(WIDTH / aspect / 2) * 2; // bộ mã hóa H.264 cần kích thước chẵn
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const pending = [];
  const interval = Math.max(MIN_INTERVAL_MS, (durationSeconds * 1000) / TARGET_FRAMES);

  const timer = setInterval(() => {
    if (video.readyState < 2 || pending.length >= MAX_FRAMES) return;
    drawCover(ctx, video, width, height, mirror);
    pending.push(new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82)));
  }, interval);

  return {
    async stop() {
      clearInterval(timer);
      const frames = (await Promise.all(pending)).filter(Boolean);
      return { frames, width, height };
    },
  };
}

function drawCover(ctx, video, width, height, mirror) {
  const srcW = video.videoWidth;
  const srcH = video.videoHeight;
  const scale = Math.max(width / srcW, height / srcH);
  const sw = width / scale;
  const sh = height / scale;
  ctx.save();
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, (srcW - sw) / 2, (srcH - sh) / 2, sw, sh, 0, 0, width, height);
  ctx.restore();
}
