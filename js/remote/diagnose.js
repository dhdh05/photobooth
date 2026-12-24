// Chẩn đoán khi không nối được: liệt kê các "đường" (ICE candidate) hai máy đã đưa ra và trạng thái thử từng cặp.
// Đọc kết quả: host = mạng nội bộ (.local là địa chỉ ẩn danh của trình duyệt), srflx = IP công cộng qua STUN,
// relay = đi vòng qua máy chủ TURN. Không có cặp nào "succeeded" nghĩa là mọi đường đều bị chặn.

const remoteSeen = new WeakMap(); // pc → danh sách nhãn các đường máy camera gửi sang
const publicIps = new WeakMap(); // pc → IP công cộng IPv4 của máy camera

/** Ghi lại các đường máy camera gửi sang (getStats chỉ liệt kê những đường đã ghép cặp). */
export function recordRemoteCandidates(pc) {
  if (!pc || remoteSeen.has(pc)) return;
  const seen = [];
  remoteSeen.set(pc, seen);
  publicIps.set(pc, new Set());
  const original = pc.addIceCandidate.bind(pc);
  pc.addIceCandidate = (candidate, ...rest) => {
    const text = candidate?.candidate ?? "";
    const parts = text.split(" ");
    if (parts.length > 7) {
      const address = parts[4];
      const kind = address.endsWith(".local") ? "mDNS" : address.includes(":") ? "IPv6" : "IPv4";
      seen.push(`${parts[7]}/${parts[2].toLowerCase()}/${kind}`);
      if (parts[7] === "srflx" && kind === "IPv4") publicIps.get(pc).add(address);
    }
    return original(candidate, ...rest);
  };
}

export async function describeConnection(pc) {
  if (!pc) return "Chưa tạo được kết nối WebRTC.";
  const lines = [
    `signaling=${pc.signalingState} ice=${pc.iceConnectionState} gathering=${pc.iceGatheringState} conn=${pc.connectionState}`,
  ];
  let stats;
  try {
    stats = await pc.getStats();
  } catch (error) {
    return `${lines[0]}\nKhông đọc được getStats: ${error.message}`;
  }
  const candidates = new Map();
  const pairs = [];
  stats.forEach((report) => {
    if (report.type === "local-candidate" || report.type === "remote-candidate") candidates.set(report.id, report);
    if (report.type === "candidate-pair") pairs.push(report);
  });
  const label = (c) => {
    if (!c) return "?";
    const address = c.address ?? c.ip ?? "";
    const kind = address.endsWith(".local") ? "mDNS" : address.includes(":") ? "IPv6" : address ? "IPv4" : "ẩn";
    return `${c.candidateType}/${c.protocol}/${kind}${c.relayProtocol ? `/${c.relayProtocol}` : ""}`;
  };
  const summary = (type) => {
    const counts = {};
    for (const c of candidates.values()) if (c.type === type) counts[label(c)] = (counts[label(c)] ?? 0) + 1;
    return Object.entries(counts).map(([k, n]) => `${k}×${n}`).join(", ") || "không có";
  };
  lines.push(`Máy này đưa ra: ${summary("local-candidate")}`);
  const sent = remoteSeen.get(pc) ?? [];
  const sentCounts = {};
  for (const item of sent) sentCounts[item] = (sentCounts[item] ?? 0) + 1;
  lines.push(`Máy camera đưa ra: ${Object.entries(sentCounts).map(([k, n]) => `${k}×${n}`).join(", ") || "không có"}`);
  // Cùng một Wi-Fi thì hai máy phải ra internet bằng cùng một IP công cộng.
  // Khác nhau nghĩa là một máy đang đi đường riêng (VPN, 4G, proxy…), nên không nối thẳng được trong mạng nhà.
  const mine = new Set([...candidates.values()]
    .filter((c) => c.type === "local-candidate" && c.candidateType === "srflx" && !(c.address ?? "").includes(":"))
    .map((c) => c.address).filter(Boolean));
  const theirs = publicIps.get(pc) ?? new Set();
  if (mine.size && theirs.size) {
    const same = [...mine].some((ip) => theirs.has(ip));
    lines.push(`IP công cộng: máy này ${[...mine].map(mask).join(", ")} · máy camera ${[...theirs].map(mask).join(", ")} → `
      + (same ? "giống nhau (cùng đường ra internet)" : "KHÁC nhau (một máy đang đi đường riêng: VPN/4G/proxy)"));
  }
  const states = {};
  for (const pair of pairs) states[pair.state] = (states[pair.state] ?? 0) + 1;
  lines.push(`Các cặp đã thử: ${Object.entries(states).map(([k, n]) => `${k}×${n}`).join(", ") || "chưa có"}`);
  return lines.join("\n");
}

/** Che bớt IP khi hiện ra màn hình: 113.161.x.x */
function mask(ip) {
  return ip.split(".").slice(0, 2).concat("x", "x").join(".");
}
