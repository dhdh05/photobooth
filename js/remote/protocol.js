// Quy ước chung giữa máy làm camera và máy xem: mã phiên, tên peer, các loại tin nhắn.
//
// Máy camera → máy xem:  { type: "state", phase, text, mirrored, manual, prompt, multiAngle }   phase: "idle" | "ready" | "shooting"
//                        { type: "countdown", value }               value = 0 là xóa số
//                        { type: "flash" }
//                        { type: "shots-begin", batch, count }      bộ ảnh vừa chụp, để máy xem tự làm ảnh riêng
//                        { type: "shot", batch, index, data }       data: ArrayBuffer JPEG
//                        { type: "shots-end", batch }
//                        { type: "capture", shot, aspect }          chụp nhiều góc: camera phụ chụp ngay
// Máy xem → máy camera:  { type: "go" }       bấm "Bắt đầu chụp" từ xa
//                        { type: "shutter" }  chụp tay: bấm chụp tấm hiện tại
//                        { type: "cancel" }   hủy lượt đang chụp
//                        { type: "angle-shot", shot, data }  ảnh từ camera phụ (ArrayBuffer JPEG)

import { getJSON } from "/photobooth/shared/js/api.js";
import { loadScript } from "/photobooth/shared/js/load-script.js";

const PEER_PREFIX = "dhdh-photobooth-";
export const CODE_LENGTH = 6;

export function newCode() {
  const digits = crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** CODE_LENGTH;
  return String(digits).padStart(CODE_LENGTH, "0");
}

export function isValidCode(code) {
  return new RegExp(`^\\d{${CODE_LENGTH}}$`).test(code);
}

export function peerIdFor(code) {
  return PEER_PREFIX + code;
}

/** Link mở thẳng chế độ xem (mã QR trỏ vào đây). */
export function viewerUrl(code) {
  const url = new URL(location.href);
  url.search = `?view=${code}`;
  url.hash = "";
  return url.href;
}

/**
 * Lớp "Peer" để hai máy nói chuyện:
 * - bản chạy trên laptop (remote_transport "lan"): qua chính máy chủ photobooth, không đi ra ngoài mạng nhà;
 * - bản web tĩnh (GitHub Pages, "peerjs"): PeerJS + WebRTC.
 */
export async function loadPeer() {
  const config = await getJSON("/photobooth/data/config.json").catch(() => ({}));
  if (config.remote_transport === "lan") return (await import("./lan-peer.js")).LanPeer;
  await loadScript("/photobooth/vendor/peerjs.min.js");
  return window.peerjs.Peer;
}
