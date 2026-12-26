// "Peer" chạy qua chính máy chủ photobooth trong mạng nhà (WebSocket /ws/relay), thay cho PeerJS + WebRTC.
// Cùng kiểu dùng như PeerJS (on/connect/call/answer…) nên host.js và camera-link.js không phải đổi.
// Hình: máy camera vẽ khung hình ra JPEG (~12 khung/giây) gửi qua máy chủ; máy xem vẽ lên canvas rồi
// biến canvas thành MediaStream để thẻ <video> hiển thị như cũ. Không có gì đi ra ngoài mạng nhà.

const FRAME_FPS = 12;
const FRAME_MAX_SIDE = 960;
const FRAME_QUALITY = 0.6;
const MAX_BUFFERED = 1_000_000; // mạng chậm: đợi gửi xong bớt rồi mới gửi khung mới

class Emitter {
  #handlers = new Map();
  on(event, handler) {
    if (!this.#handlers.has(event)) this.#handlers.set(event, new Set());
    this.#handlers.get(event).add(handler);
    return this;
  }
  once(event, handler) {
    const wrap = (...args) => { this.off(event, wrap); handler(...args); };
    return this.on(event, wrap);
  }
  off(event, handler) {
    this.#handlers.get(event)?.delete(handler);
    return this;
  }
  emit(event, ...args) {
    for (const handler of [...(this.#handlers.get(event) ?? [])]) handler(...args);
  }
}

export class LanPeer extends Emitter {
  #ws = null;
  #conns = new Map();  // mã máy kia → LanConnection
  #calls = new Map();  // mã máy kia → LanCall
  disconnected = false;
  destroyed = false;

  constructor(id, _options) {
    super();
    this.id = typeof id === "string" ? id : `v-${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
    this.#open();
  }

  get isLan() { return true; }

  #open() {
    const scheme = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${scheme}://${location.host}/ws/relay?id=${encodeURIComponent(this.id)}`);
    ws.binaryType = "arraybuffer";
    this.#ws = ws;
    let opened = false;
    ws.addEventListener("message", (event) => {
      if (typeof event.data === "string") this.#onText(JSON.parse(event.data), () => { opened = true; });
      else this.#onFrame(event.data);
    });
    ws.addEventListener("close", () => {
      if (this.destroyed || this.#ws !== ws) return;
      if (!opened) {
        this.emit("error", { type: "lan-network", message: "Không nối được máy photobooth. Máy này phải cùng mạng với laptop đang chạy photobooth." });
        return;
      }
      this.disconnected = true;
      for (const conn of this.#conns.values()) conn._remoteClosed();
      for (const call of this.#calls.values()) call._remoteClosed();
      this.emit("disconnected");
    });
  }

  reconnect() {
    if (this.destroyed) return;
    this.disconnected = false;
    this.#open();
  }

  destroy() {
    this.destroyed = true;
    for (const call of this.#calls.values()) call.close();
    for (const conn of this.#conns.values()) conn.close();
    this.#ws?.close();
    this.emit("close");
  }

  connect(peerId) {
    const conn = new LanConnection(this, peerId);
    this.#conns.set(peerId, conn);
    this._send({ to: peerId, op: "connect" });
    return conn;
  }

  call(peerId, stream) {
    this.#calls.get(peerId)?.close();
    const call = new LanCall(this, peerId, stream);
    this.#calls.set(peerId, call);
    this._send({ to: peerId, op: "call" });
    return call;
  }

  _send(message) {
    if (this.#ws?.readyState === WebSocket.OPEN) this.#ws.send(JSON.stringify(message));
  }

  _sendFrame(peerId, jpeg) {
    const ws = this.#ws;
    if (ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount > MAX_BUFFERED) return;
    const id = new TextEncoder().encode(peerId);
    const packet = new Uint8Array(1 + id.length + jpeg.byteLength);
    packet[0] = id.length;
    packet.set(id, 1);
    packet.set(new Uint8Array(jpeg), 1 + id.length);
    ws.send(packet);
  }

  _forget(peerId, item) {
    if (this.#conns.get(peerId) === item) this.#conns.delete(peerId);
    if (this.#calls.get(peerId) === item) this.#calls.delete(peerId);
  }

  #onText(message, markOpen) {
    const from = message.from;
    switch (message.op) {
      case "open":
        markOpen();
        this.emit("open", this.id);
        break;
      case "error":
        this.emit("error", { type: message.error }); // báo lỗi trước để bên nhận hiện đúng lý do
        if (message.error === "peer-unavailable") this.#conns.get(message.peer)?._remoteClosed();
        break;
      case "connect": {  // máy xem xin nối vào (máy camera nhận)
        this.#conns.get(from)?._remoteClosed();
        const conn = new LanConnection(this, from);
        this.#conns.set(from, conn);
        this._send({ to: from, op: "accept" });
        this.emit("connection", conn);
        setTimeout(() => conn._opened(), 0); // để bên nhận kịp gắn on("open")
        break;
      }
      case "accept":
        this.#conns.get(from)?._opened();
        break;
      case "data":
        this.#conns.get(from)?.emit("data", decode(message.payload));
        break;
      case "close":
        this.#conns.get(from)?._remoteClosed();
        break;
      case "call": {     // máy camera bắt đầu gửi hình (máy xem nhận)
        this.#calls.get(from)?._remoteClosed();
        const call = new LanCall(this, from, null);
        this.#calls.set(from, call);
        this.emit("call", call);
        break;
      }
      case "call-close":
        this.#calls.get(from)?._remoteClosed();
        break;
      case "gone":
        this.#conns.get(from)?._remoteClosed();
        this.#calls.get(from)?._remoteClosed();
        break;
      default:
    }
  }

  #onFrame(buffer) {
    const bytes = new Uint8Array(buffer);
    const size = bytes[0];
    const from = new TextDecoder().decode(bytes.subarray(1, 1 + size));
    this.#calls.get(from)?._frame(bytes.subarray(1 + size));
  }
}

class LanConnection extends Emitter {
  open = false;
  #closed = false;
  constructor(peer, remoteId) {
    super();
    this.provider = peer;
    this.peer = remoteId;
  }

  get isLan() { return true; }

  send(message) {
    if (this.open) this.provider._send({ to: this.peer, op: "data", payload: encode(message) });
  }

  close() {
    if (this.#closed) return;
    this.provider._send({ to: this.peer, op: "close" });
    this._remoteClosed();
  }

  _opened() {
    if (this.open || this.#closed) return;
    this.open = true;
    this.emit("open");
  }

  _remoteClosed() {
    if (this.#closed) return;
    this.#closed = true;
    this.open = false;
    this.provider._forget(this.peer, this);
    this.emit("close");
  }
}

class LanCall extends Emitter {
  #closed = false;
  #timer = null;
  #canvas = null;
  #drawing = false;

  constructor(peer, remoteId, stream) {
    super();
    this.provider = peer;
    this.peer = remoteId;
    if (stream) this.#startSending(stream);
  }

  /** Máy xem nhận cuộc gọi: dựng canvas làm nguồn hình. */
  answer() {
    this.#canvas = document.createElement("canvas");
    this.#canvas.width = 2;
    this.#canvas.height = 2;
    const stream = this.#canvas.captureStream(FRAME_FPS);
    setTimeout(() => this.emit("stream", stream), 0);
  }

  close() {
    if (this.#closed) return;
    this.provider._send({ to: this.peer, op: "call-close" });
    this._remoteClosed();
  }

  _remoteClosed() {
    if (this.#closed) return;
    this.#closed = true;
    clearInterval(this.#timer);
    this.provider._forget(this.peer, this);
    this.emit("close");
  }

  async _frame(jpeg) {
    if (!this.#canvas || this.#drawing) return; // khung trước chưa vẽ xong: bỏ khung này
    this.#drawing = true;
    try {
      const bitmap = await createImageBitmap(new Blob([jpeg], { type: "image/jpeg" }));
      if (this.#canvas.width !== bitmap.width || this.#canvas.height !== bitmap.height) {
        this.#canvas.width = bitmap.width;
        this.#canvas.height = bitmap.height;
      }
      this.#canvas.getContext("2d").drawImage(bitmap, 0, 0);
      bitmap.close?.();
    } catch { /* khung hỏng: bỏ qua */ } finally {
      this.#drawing = false;
    }
  }

  #startSending(stream) {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    video.play().catch(() => {});
    const canvas = document.createElement("canvas");
    let busy = false;
    this.#timer = setInterval(() => {
      if (busy || video.readyState < 2 || !video.videoWidth) return;
      const scale = Math.min(1, FRAME_MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      busy = true;
      canvas.toBlob(async (blob) => {
        try {
          if (blob && !this.#closed) this.provider._sendFrame(this.peer, await blob.arrayBuffer());
        } finally {
          busy = false;
        }
      }, "image/jpeg", FRAME_QUALITY);
    }, 1000 / FRAME_FPS);
  }
}

// Tin nhắn có ảnh (ArrayBuffer) → JSON: đổi phần nhị phân sang base64 và ngược lại.
function encode(value) {
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { __b64: btoa(binary) };
  }
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
  return value;
}

function decode(value) {
  if (value && typeof value === "object" && !Array.isArray(value) && typeof value.__b64 === "string") {
    const binary = atob(value.__b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]));
  return value;
}
