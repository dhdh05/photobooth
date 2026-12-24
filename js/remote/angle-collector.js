// Máy camera chính gom ảnh từ các camera phụ: mỗi tấm, mỗi máy phụ một ảnh.

const SETTLE_MS = 2500; // chụp xong tấm cuối, chờ ảnh của máy phụ về thêm tối đa chừng này

export function createAngleCollector() {
  const byShot = new Map(); // shot → Map(peerId → Blob)
  const peers = [];         // thứ tự máy phụ (theo lần đầu gửi ảnh) = thứ tự góc trong video xoay
  let notify = () => {};

  return {
    add(peerId, shot, blob) {
      if (!Number.isInteger(shot) || !(blob instanceof Blob)) return;
      if (!peers.includes(peerId)) peers.push(peerId);
      if (!byShot.has(shot)) byShot.set(shot, new Map());
      byShot.get(shot).set(peerId, blob);
      notify();
    },
    /** Chờ ảnh tấm cuối về đủ (hoặc hết giờ), trả về { peers, byShot: Map(shot → Blob[]) }, rỗng thì null. */
    async settle(lastShot) {
      const complete = () => peers.length > 0 && peers.every((peer) => byShot.get(lastShot)?.has(peer));
      if (peers.length && !complete()) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, SETTLE_MS);
          notify = () => { if (complete()) { clearTimeout(timer); resolve(); } };
        });
      }
      if (!peers.length) return null;
      const ordered = new Map();
      for (const [shot, views] of [...byShot.entries()].sort((a, b) => a[0] - b[0])) {
        ordered.set(shot, peers.filter((peer) => views.has(peer)).map((peer) => views.get(peer)));
      }
      return { peers, byShot: ordered };
    },
  };
}
