// Nút "Cho máy khác xem" trên màn chụp và bảng hiện mã QR + mã 6 số.

import { showToast } from "/photobooth/shared/js/toast.js";
import { viewerUrl } from "./protocol.js";
import { remoteHost } from "./host.js";
import { renderQr } from "./qr.js";
import { warnIfVpn } from "./vpn-check.js";

let wired = false;

/** Gắn nút và bảng một lần; chỉ hiện nút khi bản này bật tính năng xem từ xa. */
export function setupSharePanel(enabled) {
  const button = document.getElementById("remote-share");
  if (!enabled || wired) return;
  wired = true;
  button.hidden = false;
  const panel = document.getElementById("remote-panel");
  const count = document.getElementById("remote-viewers");

  let previous = 0;
  const showCount = (n) => {
    if (n > previous) panel.hidden = true; // máy xem đã vào: cất bảng mã đi cho thoáng khung hình
    previous = n;
    count.textContent = n ? `${n} máy đang xem` : "Chưa có máy nào xem";
    button.textContent = n ? `Đang có ${n} máy xem` : "Cho máy khác xem";
  };
  remoteHost.onViewersChange(showCount);

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const code = await remoteHost.start();
      document.getElementById("remote-code").textContent = code.replace(/(\d{3})(\d{3})/, "$1 $2");
      document.getElementById("remote-link").textContent = viewerUrl(code);
      await renderQr(document.getElementById("remote-qr"), viewerUrl(code));
      showCount(remoteHost.viewerCount);
      panel.hidden = false;
      warnIfVpn(); // chạy ngầm: máy này bật VPN/app proxy thì nhắc tắt tạm
    } catch (error) {
      showToast(error.message, 5000);
    } finally {
      button.disabled = false;
    }
  });
  document.getElementById("remote-close").addEventListener("click", () => { panel.hidden = true; });
}

export function hideSharePanel() {
  document.getElementById("remote-panel").hidden = true;
}
