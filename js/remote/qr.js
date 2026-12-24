// Vẽ mã QR thành SVG (thư viện qrcode-generator, MIT).

import { loadScript } from "/photobooth/shared/js/load-script.js";

export async function renderQr(container, text) {
  await loadScript("/photobooth/vendor/qrcode-generator.js");
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  container.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
