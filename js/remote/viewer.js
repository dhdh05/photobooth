// Chế độ máy xem: nhập mã (hoặc quét QR có sẵn mã), xem hình trực tiếp từ máy camera,
// thấy số đếm ngược, bấm bắt đầu hoặc hủy từ xa.

import { flash } from "/photobooth/shared/js/flash.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { keepScreenOn } from "/photobooth/shared/js/media/wake-lock.js";
import { isValidCode, loadPeer, peerIdFor } from "./protocol.js";

const CONNECT_TIMEOUT_MS = 20000;
const FLIP_KEY = "photobooth.viewer-flip"; // người xem tự lật thêm, nhớ trên máy này
let cameraMirrored = false;

const PHASE_TEXT = {
  idle: "Máy camera đang chọn ảnh hoặc chưa bật camera…",
  ready: "Máy camera đã sẵn sàng",
  shooting: "Đang chụp",
};

export async function runViewer(initialCode) {
  const els = {
    form: document.getElementById("viewer-form"),
    input: document.getElementById("viewer-code"),
    join: document.getElementById("viewer-join"),
    progress: document.getElementById("viewer-progress"),
    error: document.getElementById("viewer-error"),
    live: document.getElementById("viewer-live"),
    video: document.getElementById("viewer-video"),
    count: document.getElementById("viewer-countdown"),
    status: document.getElementById("viewer-status"),
    go: document.getElementById("viewer-go"),
    cancel: document.getElementById("viewer-cancel"),
    flip: document.getElementById("viewer-flip"),
  };
  els.flip.addEventListener("click", () => {
    try { localStorage.setItem(FLIP_KEY, userFlip() ? "0" : "1"); } catch { /* trình duyệt chặn lưu: chỉ lật trong lần này */ }
    applyMirror(els);
  });
  showScreen("viewer");
  let code = isValidCode(initialCode ?? "") ? initialCode : null;
  if (code) els.input.value = code;
  for (;;) {
    if (!code) code = await askCode(els);
    try {
      els.form.hidden = false;
      els.join.disabled = true;
      els.progress.textContent = "Đang tải…";
      const Peer = await loadPeer();
      await watch(Peer, code, els);
      return;
    } catch (error) {
      els.error.textContent = error.message;
      code = null;
    }
  }
}

async function askCode(els) {
  els.form.hidden = false;
  els.live.hidden = true;
  els.join.disabled = false;
  els.progress.textContent = "";
  for (;;) {
    await waitForClick(els.join);
    els.error.textContent = "";
    const code = els.input.value.replace(/\D/g, "");
    if (isValidCode(code)) return code;
    els.error.textContent = "Mã gồm 6 chữ số, xem trên máy đang làm camera";
  }
}

/** Kết nối và xem cho tới khi máy camera đóng phòng (khi đó ném lỗi để hỏi lại mã). */
function watch(Peer, code, els) {
  return new Promise((_resolve, reject) => {
    els.error.textContent = "";
    els.progress.textContent = "Đang kết nối máy chủ ghép nối…";
    const peer = new Peer({ debug: 0 });
    let releaseWake = () => {};
    let connected = false;
    let finished = false;
    const fail = (message) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      releaseWake();
      peer.destroy();
      els.progress.textContent = "";
      reject(new Error(message));
    };
    const timer = setTimeout(() => {
      if (!connected) {
        fail("Chờ quá lâu mà không nối được. Kiểm tra: máy camera đang mở trang và đã bấm \"Cho máy khác xem\", "
          + "màn hình máy camera không bị khóa, và hai máy đều có internet. Nếu vẫn không được, thử cho hai máy dùng chung một Wi-Fi hoặc điểm phát.");
      }
    }, CONNECT_TIMEOUT_MS);
    peer.on("error", (error) => {
      if (error.type === "peer-unavailable") fail("Không tìm thấy máy camera với mã này. Kiểm tra lại mã hoặc mở lại chế độ xem trên máy camera.");
      else if (error.type === "network" || error.type === "server-error" || error.type === "socket-error") fail("Không kết nối được máy chủ ghép nối. Kiểm tra internet của máy này.");
      else if (error.type === "browser-incompatible") fail("Trình duyệt này chưa hỗ trợ xem từ xa");
      else fail(error.message || "Mất kết nối");
    });
    peer.on("call", (call) => {
      call.answer();
      call.on("stream", (stream) => {
        els.video.srcObject = stream;
        els.video.play().catch(() => {});
      });
    });
    peer.on("open", () => {
      els.progress.textContent = "Đang tìm máy camera…";
      const conn = peer.connect(peerIdFor(code), { reliable: true });
      watchIce(conn, els, fail);
      conn.on("open", async () => {
        connected = true;
        clearTimeout(timer);
        els.progress.textContent = "";
        els.form.hidden = true;
        els.live.hidden = false;
        releaseWake = await keepScreenOn();
        els.go.onclick = () => conn.send({ type: "go" });
        els.cancel.onclick = () => conn.send({ type: "cancel" });
      });
      conn.on("data", (message) => onMessage(message, els));
      conn.on("close", () => fail(connected ? "Máy camera đã đóng chế độ xem" : "Máy camera từ chối kết nối"));
    });
  });
}

/** Báo tiến độ mở đường truyền trực tiếp giữa hai máy; báo lỗi rõ khi mạng chặn. */
function watchIce(conn, els, fail) {
  const pc = conn.peerConnection;
  if (!pc) return;
  pc.addEventListener("iceconnectionstatechange", () => {
    if (pc.iceConnectionState === "checking") els.progress.textContent = "Đã thấy máy camera, đang mở đường truyền…";
    if (pc.iceConnectionState === "failed") {
      fail("Đã thấy máy camera nhưng mạng chặn đường truyền trực tiếp. Thử cho hai máy dùng chung một Wi-Fi hoặc điểm phát.");
    }
  });
}

function onMessage(message, els) {
  if (message.type === "state") {
    els.status.textContent = message.text || PHASE_TEXT[message.phase] || "";
    cameraMirrored = Boolean(message.mirrored);
    applyMirror(els);
    els.go.hidden = message.phase !== "ready";
    els.cancel.hidden = message.phase !== "shooting";
    if (message.phase === "idle") els.video.srcObject = null;
  } else if (message.type === "countdown") {
    els.count.textContent = message.value ? String(message.value) : "";
    els.count.classList.toggle("final", message.value > 0 && message.value <= 3);
  } else if (message.type === "flash") {
    flash();
  }
}

function userFlip() {
  try { return localStorage.getItem(FLIP_KEY) === "1"; } catch { return false; }
}

/** Lật = lật của máy camera, đảo thêm một lần nếu người xem bấm "Lật ngang". */
function applyMirror(els) {
  els.video.classList.toggle("mirrored", cameraMirrored !== userFlip());
  els.flip.setAttribute("aria-pressed", String(userFlip()));
}
