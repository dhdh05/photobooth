// Ngày tháng kiểu đèn LED 7 đoạn màu cam ở góc dưới phải (giống bản Python), ví dụ '26 12 04.

const SEGMENTS = {
  0: "1111110", 1: "0110000", 2: "1101101", 3: "1111001", 4: "0110011",
  5: "1011011", 6: "1011111", 7: "1110000", 8: "1111111", 9: "1111011",
};

export function dateStamp(ctx, when) {
  const { width: w, height: h } = ctx.canvas;
  const pad = (n) => String(n).padStart(2, "0");
  const text = `'${pad(when.getFullYear() % 100)} ${pad(when.getMonth() + 1)} ${pad(when.getDate())}`;
  const digitH = h * 0.055;
  const digitW = digitH * 0.5;
  const thick = digitH * 0.11;
  const gap = digitH * 0.22;
  const widths = [...text].map((ch) => (ch === "'" ? digitW * 0.35 : ch === " " ? digitW * 0.6 : digitW));
  let x = w - w * 0.05 - widths.reduce((a, b) => a + b, 0) - gap * (text.length - 1);
  const y = h - h * 0.06 - digitH;

  ctx.save();
  ctx.fillStyle = "rgb(255,170,80)";
  ctx.shadowColor = "rgba(255,140,40,0.9)";
  ctx.shadowBlur = thick * 2.5;
  [...text].forEach((ch, i) => {
    if (ch === "'") ctx.fillRect(x, y, thick, digitH * 0.25);
    else if (SEGMENTS[ch]) drawDigit(ctx, x, y, digitW, digitH, thick, SEGMENTS[ch]);
    x += widths[i] + gap;
  });
  ctx.restore();
}

function drawDigit(ctx, x, y, w, h, t, bits) {
  const half = h / 2;
  const rects = [
    [x + t, y, w - 2 * t, t],
    [x + w - t, y + t, t, half - 1.5 * t],
    [x + w - t, y + half + t / 2, t, half - 1.5 * t],
    [x + t, y + h - t, w - 2 * t, t],
    [x, y + half + t / 2, t, half - 1.5 * t],
    [x, y + t, t, half - 1.5 * t],
    [x + t, y + half - t / 2, w - 2 * t, t],
  ];
  rects.forEach((rect, i) => bits[i] === "1" && ctx.fillRect(...rect));
}
