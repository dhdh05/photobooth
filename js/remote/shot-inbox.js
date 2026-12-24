// Máy xem: gom các ảnh máy camera gửi sang thành từng bộ (mỗi lượt chụp là một bộ).

export function createShotInbox({ onProgress, onComplete }) {
  let current = null; // { batch, count, parts[] }

  return {
    /** Trả true nếu tin nhắn thuộc về việc nhận ảnh. */
    handle(message) {
      if (message.type === "shots-begin") {
        current = { batch: message.batch, count: message.count, parts: new Array(message.count) };
        onProgress(0, message.count);
        return true;
      }
      if (message.type === "shot" && current?.batch === message.batch) {
        current.parts[message.index] = new Blob([message.data], { type: "image/jpeg" });
        onProgress(current.parts.filter(Boolean).length, current.count);
        return true;
      }
      if (message.type === "shots-end" && current?.batch === message.batch) {
        const shots = current.parts.filter(Boolean);
        const complete = shots.length === current.count;
        current = null;
        if (complete) onComplete(shots);
        return true;
      }
      return false;
    },
  };
}
