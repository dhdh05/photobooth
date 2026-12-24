// Máy làm camera: mở một "phòng" theo mã 6 số, gửi hình trực tiếp và trạng thái đếm ngược cho mọi máy xem.
// Hình đi thẳng giữa hai máy (WebRTC); máy chủ PeerJS chỉ dùng để hai bên tìm thấy nhau.
// Mở một lần là giữ suốt lúc trang còn mở, các lượt chụp sau dùng lại mã cũ.

import { loadPeer, newCode, peerIdFor } from "./protocol.js";

const CODE_KEY = "photobooth.remote-code";
const MAX_ID_RETRIES = 3;

class RemoteHost {
  #peer = null;
  #code = null;
  #viewers = new Map(); // peerId của máy xem → { conn, call }
  #stream = null;
  #state = { type: "state", phase: "idle", text: "", mirrored: false, manual: false, prompt: null, multiAngle: false };
  #commandHandler = null;
  #angleHandler = null;
  #listeners = new Set();

  get viewerCount() { return this.#viewers.size; }

  /** Mở phòng, trả về mã. Gọi lại khi đã mở thì trả mã cũ. */
  async start() {
    if (this.#peer) return this.#code;
    const Peer = await loadPeer();
    let code = sessionStorage.getItem(CODE_KEY) || newCode();
    for (let attempt = 0; ; attempt += 1) {
      try {
        this.#peer = await openPeer(Peer, peerIdFor(code));
        break;
      } catch (error) {
        if (error.type !== "unavailable-id" || attempt >= MAX_ID_RETRIES) throw friendlyError(error);
        code = newCode(); // mã đang bị máy khác dùng: đổi mã khác
      }
    }
    this.#code = code;
    sessionStorage.setItem(CODE_KEY, code);
    this.#peer.on("connection", (conn) => this.#accept(conn));
    this.#peer.on("disconnected", () => this.#peer?.reconnect()); // mất mạng thoáng qua: nối lại máy chủ ghép nối
    // iPhone khóa màn hình / chuyển app sẽ cắt kết nối tới máy chủ: mở lại là nối lại ngay
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && this.#peer?.disconnected) this.#peer.reconnect();
    });
    return code;
  }

  /** Đổi luồng camera đang phát (null khi tắt camera giữa các lượt). */
  setStream(stream) {
    this.#stream = stream;
    for (const [peerId, viewer] of this.#viewers) this.#callViewer(peerId, viewer);
  }

  /**
   * phase: idle | ready | shooting. mirrored: máy xem có lật hình không.
   * manual: chụp tay (máy xem có nút Chụp). prompt: đề tạo dáng của tấm đang chụp (nếu bật).
   * multiAngle: đang bật Chụp nhiều góc (máy xem có nút "Làm camera phụ").
   */
  setState(phase, text = "", { mirrored = this.#state.mirrored, manual = false, prompt = null, multiAngle = this.#state.multiAngle } = {}) {
    this.#state = { type: "state", phase, text, mirrored, manual, prompt, multiAngle };
    this.#broadcast(this.#state);
  }

  /**
   * Gửi bộ ảnh vừa chụp cho mọi máy đang xem để họ tự chọn ảnh, frame, film riêng.
   * Chạy nền, không bắt máy camera chờ. Thư viện tự chia nhỏ ảnh lớn khi gửi.
   */
  async offerShots(shots) {
    const targets = [...this.#viewers.values()].map(({ conn }) => conn).filter((conn) => conn.open);
    if (!targets.length) return;
    const batch = `${Date.now()}`;
    const buffers = await Promise.all(shots.map((blob) => blob.arrayBuffer()));
    for (const conn of targets) {
      try {
        conn.send({ type: "shots-begin", batch, count: buffers.length });
        buffers.forEach((data, index) => conn.send({ type: "shot", batch, index, data }));
        conn.send({ type: "shots-end", batch });
      } catch {
        /* máy xem vừa rớt: bỏ qua máy đó */
      }
    }
  }

  countdown(value) { this.#broadcast({ type: "countdown", value }); }

  /** Chụp nhiều góc: báo các camera phụ chụp tấm này ngay (cắt theo khung aspect). */
  requestAngles(shot, aspect) { this.#broadcast({ type: "capture", shot, aspect }); }

  /** Nhận ảnh từ camera phụ: handler(peerId, shot, blob). Chỉ một nơi nghe tại một lúc. */
  onAngleShot(handler) {
    this.#angleHandler = handler;
    return () => { if (this.#angleHandler === handler) this.#angleHandler = null; };
  }
  flash() { this.#broadcast({ type: "flash" }); }

  /** Lệnh từ máy xem ("go", "cancel"). Chỉ một nơi nghe tại một lúc. */
  onCommand(handler) {
    this.#commandHandler = handler;
    return () => { if (this.#commandHandler === handler) this.#commandHandler = null; };
  }

  /** Báo khi số máy xem thay đổi. */
  onViewersChange(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #accept(conn) {
    conn.on("open", () => {
      const viewer = { conn, call: null };
      this.#viewers.set(conn.peer, viewer);
      conn.send(this.#state);
      this.#callViewer(conn.peer, viewer);
      this.#notify();
    });
    conn.on("data", (message) => {
      if (!message || typeof message.type !== "string") return;
      if (message.type === "angle-shot" && message.data) {
        this.#angleHandler?.(conn.peer, message.shot, new Blob([message.data], { type: "image/jpeg" }));
      } else {
        this.#commandHandler?.(message.type);
      }
    });
    const drop = () => {
      const viewer = this.#viewers.get(conn.peer);
      if (!viewer || viewer.conn !== conn) return;
      viewer.call?.close();
      this.#viewers.delete(conn.peer);
      this.#notify();
    };
    conn.on("close", drop);
    conn.on("error", drop);
  }

  #callViewer(peerId, viewer) {
    viewer.call?.close();
    viewer.call = this.#stream ? this.#peer.call(peerId, this.#stream) : null;
  }

  #broadcast(message) {
    for (const { conn } of this.#viewers.values()) if (conn.open) conn.send(message);
  }

  #notify() {
    for (const listener of this.#listeners) listener(this.#viewers.size);
  }
}

function openPeer(Peer, id) {
  return new Promise((resolve, reject) => {
    const peer = new Peer(id, { debug: 0 });
    const onError = (error) => {
      peer.destroy();
      reject(error);
    };
    peer.once("open", () => {
      peer.off("error", onError);
      peer.on("error", () => {}); // lỗi lẻ sau khi đã mở (một máy xem rớt…) không làm hỏng phòng
      resolve(peer);
    });
    peer.once("error", onError);
  });
}

function friendlyError(error) {
  if (error.type === "network" || error.type === "server-error" || error.type === "socket-error") {
    return new Error("Cần có mạng internet để mở chế độ xem từ xa");
  }
  if (error.type === "browser-incompatible") return new Error("Trình duyệt này chưa hỗ trợ xem từ xa");
  return error;
}

export const remoteHost = new RemoteHost();
