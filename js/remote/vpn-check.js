// Máy camera đang bật VPN / app proxy (Shadowrocket, Clash, 1.1.1.1…) thì trình duyệt chỉ đưa ra địa chỉ ảo của nó,
// máy khác không nối thẳng vào được. Kiểm tra ngay khi bấm "Cho máy khác xem" để nhắc tắt tạm, khỏi chờ báo lỗi.
// Chỉ bản web tĩnh (WebRTC); bản chạy trên laptop đi qua máy chủ trong mạng nhà nên không bị ảnh hưởng.

import { getJSON } from "/photobooth/shared/js/api.js";
import { openModal } from "/photobooth/shared/js/modal.js";

const GATHER_MS = 2500;
let warned = false;

/** 198.18.0.0/15: dải app proxy kiểu Shadowrocket/Clash/Surge dùng; 100.64.0.0/10: Tailscale và một số VPN. */
export function isVpnAddress(ip) {
  return /^198\.1[89]\./.test(ip) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);
}

/** Các địa chỉ IPv4 nội bộ trình duyệt sẽ đưa ra cho máy khác. */
export async function localHostAddresses() {
  const pc = new RTCPeerConnection();
  const found = new Set();
  try {
    pc.createDataChannel("check");
    pc.addEventListener("icecandidate", (event) => {
      const parts = event.candidate?.candidate?.split(" ") ?? [];
      if (parts[7] === "host" && /^\d+\.\d+\.\d+\.\d+$/.test(parts[4])) found.add(parts[4]);
    });
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, GATHER_MS);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState === "complete") { clearTimeout(timer); resolve(); }
      });
    });
  } finally {
    pc.close();
  }
  return [...found];
}

/** Gọi sau khi mở bảng mã: thấy chỉ có địa chỉ VPN/proxy thì hiện popup nhắc (mỗi lần mở trang nhắc một lần). */
export async function warnIfVpn() {
  if (warned || typeof RTCPeerConnection === "undefined") return;
  try {
    const config = await getJSON("/photobooth/data/config.json");
    if (config.remote_transport === "lan") return;
    const addresses = await localHostAddresses();
    if (!addresses.length || !addresses.every(isVpnAddress)) return;
    warned = true;
    showVpnPopup();
  } catch { /* không kiểm tra được thì thôi, không làm phiền */ }
}

function showVpnPopup() {
  const content = document.createElement("div");
  content.className = "vpn-warning";
  content.innerHTML = `
    <h2>Máy này đang bật VPN</h2>
    <p>Máy đang dùng VPN hoặc app proxy (Shadowrocket, Clash, 1.1.1.1…), nên máy khác <b>sẽ không xem được camera</b>.</p>
    <p>Tắt tạm: mở <b>Cài đặt</b>, gạt công tắc <b>VPN</b> ở đầu trang (hoặc tắt trong app), rồi bấm lại "Cho máy khác xem".
      Chụp xong bật lại như cũ.</p>
    <p class="vpn-note">Máy xem cũng nên tắt VPN nếu vẫn không xem được.</p>
    <button class="btn" type="button">Đã hiểu</button>`;
  const popup = openModal(content);
  content.querySelector("button").addEventListener("click", () => popup.close());
}
