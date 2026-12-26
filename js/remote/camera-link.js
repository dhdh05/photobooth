// Máy xem nối tới máy camera theo mã. Không đụng giao diện: báo tiến độ, tin nhắn và luồng hình qua callback.
// connectToCamera() trả về khi đã nối (kèm send và closed), hoặc ném lỗi dễ hiểu kèm chi tiết kỹ thuật.

import { describeConnection, recordRemoteCandidates } from "./diagnose.js";
import { loadPeer, peerIdFor } from "./protocol.js";

const CONNECT_TIMEOUT_MS = 30000; // đủ để thử cả đường vòng qua máy chủ trung gian (TURN)

const PEER_ERRORS = {
  "peer-unavailable": "Không tìm thấy máy camera với mã này. Kiểm tra lại mã hoặc mở lại chế độ xem trên máy camera.",
  network: "Không kết nối được máy chủ ghép nối. Kiểm tra internet của máy này.",
  "server-error": "Không kết nối được máy chủ ghép nối. Kiểm tra internet của máy này.",
  "socket-error": "Không kết nối được máy chủ ghép nối. Kiểm tra internet của máy này.",
  "browser-incompatible": "Trình duyệt này chưa hỗ trợ xem từ xa",
};
const TIMEOUT_NO_ANSWER = "Chờ quá lâu mà không nối được. Kiểm tra: máy camera đang mở trang và đã bấm \"Cho máy khác xem\", "
  + "màn hình máy camera không bị khóa, và hai máy đều có internet.";
const TIMEOUT_NO_PATH = "Đã thấy máy camera nhưng không mở được đường truyền hình. Xem \"Chi tiết kỹ thuật\" bên dưới để biết kẹt ở đâu.";
const ICE_FAILED = "Đã thấy máy camera nhưng mọi đường truyền đều thất bại. Xem \"Chi tiết kỹ thuật\" bên dưới.";

export class LinkError extends Error {
  constructor(message, details = "", help = false) {
    super(message);
    this.details = details;
    this.help = help; // hiện hướng dẫn phát wifi riêng (bản web: lỗi do mạng chặn đường truyền)
  }
}

/**
 * @param {{ onProgress(text), onMessage(message), onStream(stream) }} handlers
 * @returns {Promise<{ send(message), closed: Promise<string> }>} closed trả lý do khi phòng bị đóng
 */
export async function connectToCamera(code, { onProgress, onMessage, onStream }) {
  onProgress("Đang tải…");
  const Peer = await loadPeer();
  onProgress(Peer.prototype.isLan !== undefined ? "Đang nối qua máy photobooth…" : "Đang kết nối máy chủ ghép nối…");
  const peer = new Peer({ debug: 0 });
  let conn = null;

  let reportClosed;
  const closed = new Promise((resolve) => (reportClosed = resolve));

  const opened = new Promise((resolve, reject) => {
    let phase = "connecting"; // connecting → open → closed
    const fail = async (message) => {
      if (phase === "closed") return;
      const wasOpen = phase === "open";
      phase = "closed";
      clearTimeout(timer);
      if (wasOpen) {
        reportClosed(message); // đã nối rồi mới rớt
      } else {
        const details = conn?.isLan ? null : await describeConnection(conn?.peerConnection); // đọc trước khi hủy kết nối
        if (details) console.warn("[xem từ xa]", details);
        const networkBlocked = !conn?.isLan && [TIMEOUT_NO_ANSWER, TIMEOUT_NO_PATH, ICE_FAILED].includes(message);
        reject(new LinkError(message, details, networkBlocked));
      }
      peer.destroy();
    };
    const timer = setTimeout(() => fail(conn?.peerConnection?.remoteDescription ? TIMEOUT_NO_PATH : TIMEOUT_NO_ANSWER),
      CONNECT_TIMEOUT_MS);

    peer.on("error", (error) => fail(PEER_ERRORS[error.type] ?? (error.message || "Mất kết nối")));
    peer.on("call", (call) => {
      call.answer();
      call.on("stream", onStream);
    });
    peer.on("open", () => {
      onProgress("Đang tìm máy camera…");
      conn = peer.connect(peerIdFor(code), { reliable: true });
      watchIce(conn.peerConnection, onProgress, () => fail(ICE_FAILED));
      conn.on("open", () => {
        if (phase !== "connecting") return;
        phase = "open";
        clearTimeout(timer);
        resolve();
      });
      conn.on("data", onMessage);
      conn.on("close", () => fail(phase === "open" ? "Máy camera đã đóng chế độ xem" : "Máy camera từ chối kết nối"));
    });
  });

  await opened;
  return { send: (message) => conn.open && conn.send(message), closed };
}

function watchIce(pc, onProgress, onFailed) {
  if (!pc) return;
  recordRemoteCandidates(pc);
  pc.addEventListener("iceconnectionstatechange", () => {
    if (pc.iceConnectionState === "checking") onProgress("Đã thấy máy camera, đang mở đường truyền…");
    if (pc.iceConnectionState === "failed") onFailed();
  });
}
