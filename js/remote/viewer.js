// Chế độ máy xem: nhập mã (hoặc quét QR có sẵn mã), xem hình trực tiếp từ máy camera,
// thấy số đếm ngược, bấm bắt đầu hoặc hủy từ xa.

import { flash } from "/photobooth/shared/js/flash.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { keepScreenOn } from "/photobooth/shared/js/media/wake-lock.js";
import { isValidCode, loadPeer, peerIdFor } from "./protocol.js";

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
    error: document.getElementById("viewer-error"),
    live: document.getElementById("viewer-live"),
    video: document.getElementById("viewer-video"),
    count: document.getElementById("viewer-countdown"),
    status: document.getElementById("viewer-status"),
    go: document.getElementById("viewer-go"),
    cancel: document.getElementById("viewer-cancel"),
  };
  showScreen("viewer");
  const Peer = await loadPeer();
  let code = isValidCode(initialCode ?? "") ? initialCode : null;
  for (;;) {
    if (!code) code = await askCode(els);
    try {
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
  for (;;) {
    await waitForClick(els.join);
    const code = els.input.value.replace(/\D/g, "");
    if (isValidCode(code)) return code;
    els.error.textContent = "Mã gồm 6 chữ số, xem trên máy đang làm camera";
  }
}

/** Kết nối và xem cho tới khi máy camera đóng phòng (khi đó ném lỗi để hỏi lại mã). */
function watch(Peer, code, els) {
  return new Promise((resolve, reject) => {
    els.error.textContent = "";
    els.status.textContent = "Đang kết nối…";
    const peer = new Peer({ debug: 0 });
    let releaseWake = () => {};
    const fail = (message) => {
      releaseWake();
      peer.destroy();
      reject(new Error(message));
    };
    peer.on("error", (error) => {
      if (error.type === "peer-unavailable") fail("Không tìm thấy máy camera với mã này. Kiểm tra lại mã hoặc mở lại chế độ xem trên máy camera.");
      else if (error.type === "network" || error.type === "server-error") fail("Cần có mạng internet để xem từ xa");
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
      const conn = peer.connect(peerIdFor(code), { reliable: true });
      conn.on("open", async () => {
        els.form.hidden = true;
        els.live.hidden = false;
        releaseWake = await keepScreenOn();
        els.go.onclick = () => conn.send({ type: "go" });
        els.cancel.onclick = () => conn.send({ type: "cancel" });
      });
      conn.on("data", (message) => onMessage(message, els));
      conn.on("close", () => fail("Máy camera đã đóng chế độ xem"));
    });
    void resolve; // phiên xem kéo dài tới khi bị đóng
  });
}

function onMessage(message, els) {
  if (message.type === "state") {
    els.status.textContent = message.text || PHASE_TEXT[message.phase] || "";
    els.video.classList.toggle("mirrored", Boolean(message.mirrored));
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
