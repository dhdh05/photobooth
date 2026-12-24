// Dải câu chúc ở chân mỗi bản dải ảnh, vẽ bằng canvas.
// Cùng kích thước, màu, font với backend/photobooth/imaging/fortune_ribbon.py để ảnh ra giống nhau.

const BASE_WIDTH = 600;
const MARGIN = 24, BOTTOM = 16, HEIGHT = 96, RADIUS = 20;
const TITLE_SIZE = 15, TEXT_SIZE = 22, MIN_TEXT_SIZE = 16;
const PADDING_X = 18;
const FILL = "rgba(255, 255, 255, 0.9)";
const TITLE_COLOR = "rgb(179, 32, 27)";
const TEXT_COLOR = "rgb(58, 29, 20)";
const MAX_LINES = 2;
const FAMILY = "PhotoboothSans";
const FONT_URL = "/photobooth/shared/fonts/Montserrat.ttf";

let fontReady = null;

/** Nạp font một lần (font có dấu tiếng Việt, giống bản in từ máy chủ). Lỗi thì dùng font hệ thống. */
export function loadFortuneFont() {
  fontReady ??= new FontFace(FAMILY, `url(${FONT_URL})`, { weight: "100 900" })
    .load()
    .then((face) => { document.fonts.add(face); })
    .catch(() => {});
  return fontReady;
}

/** Vẽ câu chúc lên chân dải (ctx của canvas dải, kích thước stripW × stripH). */
export function drawFortune(ctx, stripW, stripH, fortune) {
  const scale = stripW / BASE_WIDTH;
  const s = (value) => Math.round(value * scale);
  const left = s(MARGIN), right = stripW - s(MARGIN);
  const bottom = stripH - s(BOTTOM), top = bottom - s(HEIGHT);
  const centerX = (left + right) / 2;

  ctx.save();
  ctx.fillStyle = FILL;
  ctx.beginPath();
  ctx.roundRect(left, top, right - left, bottom - top, s(RADIUS));
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = TITLE_COLOR;
  ctx.font = font(800, s(TITLE_SIZE));
  ctx.fillText(fortune.title.toUpperCase(), centerX, top + s(10));

  const maxWidth = right - left - 2 * s(PADDING_X);
  const { size, lines } = fitText(ctx, fortune.text, s(TEXT_SIZE), s(MIN_TEXT_SIZE), maxWidth);
  ctx.font = font(600, size);
  ctx.fillStyle = TEXT_COLOR;
  const lineHeight = Math.round(size * 1.25);
  let y = top + s(10) + s(TITLE_SIZE) + s(8);
  const free = bottom - s(8) - y;
  y += Math.max(0, Math.floor((free - lineHeight * lines.length) / 2));
  lines.forEach((line, i) => ctx.fillText(line, centerX, y + i * lineHeight));
  ctx.restore();
}

function fitText(ctx, text, size, minSize, maxWidth) {
  let lines;
  for (;;) {
    ctx.font = font(600, size);
    lines = wrap(text, (candidate) => ctx.measureText(candidate).width, maxWidth);
    if (lines.length <= MAX_LINES || size <= minSize) break;
    size -= 1;
  }
  if (lines.length > MAX_LINES) {
    lines = lines.slice(0, MAX_LINES);
    let last = lines[MAX_LINES - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[MAX_LINES - 1] = `${last.trimEnd()}…`;
  }
  return { size, lines };
}

/** Xuống dòng theo từ (giống wrap() bên Python). */
export function wrap(text, measure, maxWidth) {
  const lines = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && measure(candidate) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function font(weight, size) {
  return `${weight} ${size}px ${FAMILY}, system-ui, sans-serif`;
}
