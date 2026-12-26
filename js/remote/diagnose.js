// Chẩn đoán khi không nối được: các "đường" (ICE candidate) hai máy đưa ra, diễn biến trạng thái theo thời gian,
// và từng cặp đường đã thử (gửi bao nhiêu gói kiểm tra, nhận lại bao nhiêu).
// Đọc kết quả: host = mạng nội bộ (.local là địa chỉ ẩn danh của trình duyệt), srflx = IP công cộng qua STUN,
// relay = đi vòng qua máy chủ TURN. Gửi đi mà không nhận lại = chiều về bị chặn (tường lửa, mạng chặn).

const watched = new WeakMap(); // pc → { start, timeline, remote[], publicIps, lastPairs, timer }
const POLL_MS = 1000;
const MAX_PAIRS_SHOWN = 6;

/** Bắt đầu theo dõi một kết nối: ghi đường máy camera gửi sang, trạng thái theo thời gian, ảnh chụp các cặp. */
export function recordRemoteCandidates(pc) {
  if (!pc || watched.has(pc)) return;
  const info = { start: performance.now(), timeline: [], remote: [], remoteHosts: [], publicIps: new Set(), lastPairs: [], timer: null };
  watched.set(pc, info);

  const original = pc.addIceCandidate.bind(pc);
  pc.addIceCandidate = (candidate, ...rest) => {
    const parts = (candidate?.candidate ?? "").split(" ");
    if (parts.length > 7 && parts[7] === "host") info.remoteHosts.push(parts[4]);
    if (parts.length > 7) {
      info.remote.push(`${parts[7]}/${parts[2].toLowerCase()}/${addressLabel(parts[4])}`);
      if (parts[7] === "srflx" && isIPv4(parts[4])) info.publicIps.add(parts[4]);
    }
    return original(candidate, ...rest);
  };

  const mark = () => info.timeline.push(`${pc.iceConnectionState} ${((performance.now() - info.start) / 1000).toFixed(1)}s`);
  mark();
  pc.addEventListener("iceconnectionstatechange", mark);
  // getStats sau khi hỏng có thể không còn cặp nào: chụp lại mỗi giây, giữ bản cuối còn cặp
  info.timer = setInterval(async () => {
    if (pc.connectionState === "closed") return clearInterval(info.timer);
    try {
      const pairs = readPairs(await pc.getStats());
      if (pairs.length) info.lastPairs = pairs;
    } catch { /* bỏ qua */ }
  }, POLL_MS);
}

export async function describeConnection(pc) {
  if (!pc) return "Chưa tạo được kết nối WebRTC.";
  const info = watched.get(pc);
  if (info) clearInterval(info.timer);
  const lines = [`signaling=${pc.signalingState} ice=${pc.iceConnectionState} gathering=${pc.iceGatheringState} conn=${pc.connectionState}`];
  if (info?.timeline.length) lines.push(`Diễn biến: ${info.timeline.join(" → ")}`);

  let stats = null;
  try {
    stats = await pc.getStats();
  } catch (error) {
    lines.push(`Không đọc được getStats: ${error.message}`);
  }
  const local = {};
  const mine = new Set();
  stats?.forEach((report) => {
    if (report.type !== "local-candidate") return;
    const key = `${report.candidateType}/${report.protocol}/${addressLabel(report.address ?? report.ip ?? "")}`;
    local[key] = (local[key] ?? 0) + 1;
    if (report.candidateType === "srflx" && isIPv4(report.address ?? "")) mine.add(report.address);
  });
  lines.push(`Máy này đưa ra: ${countText(local)}`);
  const remote = {};
  for (const item of info?.remote ?? []) remote[item] = (remote[item] ?? 0) + 1;
  lines.push(`Máy camera đưa ra: ${countText(remote)}`);

  // Cùng một mạng thì hai máy ra internet bằng cùng một IP công cộng; khác nhau là một máy đi đường riêng (VPN, 4G…)
  const theirs = info?.publicIps ?? new Set();
  if (mine.size && theirs.size) {
    const same = [...mine].some((ip) => theirs.has(ip));
    lines.push(`IP công cộng: máy này ${[...mine].map(mask).join(", ")} · máy camera ${[...theirs].map(mask).join(", ")} → `
      + (same ? "giống nhau (cùng đường ra internet)" : "KHÁC nhau (một máy đang đi đường riêng: VPN/4G/proxy)"));
  }

  const hint = vpnHint(info?.remoteHosts ?? []);
  if (hint) lines.push(hint);

  const now = stats ? readPairs(stats) : [];
  const pairs = now.length ? now : info?.lastPairs ?? [];
  if (!pairs.length) {
    lines.push("Các cặp đã thử: chưa có");
  } else {
    lines.push(`Các cặp đã thử${now.length ? "" : " (lần chụp cuối trước khi hỏng)"}:`);
    for (const pair of pairs.slice(0, MAX_PAIRS_SHOWN)) lines.push(`  ${pair}`);
    if (pairs.length > MAX_PAIRS_SHOWN) lines.push(`  … và ${pairs.length - MAX_PAIRS_SHOWN} cặp khác`);
  }
  return lines.join("\n");
}

/** Danh sách cặp đã thử, cặp tốt nhất lên đầu: "host 192.168.137.x ⇄ host 192.168.137.x: succeeded, gửi 5/nhận 5". */
function readPairs(stats) {
  const candidates = new Map();
  const pairs = [];
  stats.forEach((report) => {
    if (report.type === "local-candidate" || report.type === "remote-candidate") candidates.set(report.id, report);
    if (report.type === "candidate-pair") pairs.push(report);
  });
  const side = (id) => {
    const c = candidates.get(id);
    return c ? `${c.candidateType} ${addressLabel(c.address ?? c.ip ?? "")}` : "?";
  };
  const rank = { succeeded: 0, "in-progress": 1, waiting: 2, frozen: 3, failed: 4 };
  return pairs
    .sort((a, b) => (rank[a.state] ?? 5) - (rank[b.state] ?? 5) || (b.requestsSent ?? 0) - (a.requestsSent ?? 0))
    .map((p) => `${side(p.localCandidateId)} ⇄ ${side(p.remoteCandidateId)}: ${p.state}${p.nominated ? " (đã chọn)" : ""}`
      + `, gửi ${p.requestsSent ?? 0}/nhận ${p.responsesReceived ?? 0}`);
}

/**
 * Máy camera chỉ đưa ra địa chỉ của VPN/ứng dụng proxy (không có địa chỉ wifi thật) thì máy xem không thể nối thẳng.
 * 198.18.0.0/15: dải các app proxy kiểu Shadowrocket/Clash/Surge dùng; 100.64.0.0/10: Tailscale, một số VPN.
 */
function vpnHint(hosts) {
  const ipv4 = hosts.filter(isIPv4);
  if (!ipv4.length) return "";
  const vpn = (ip) => /^198\.1[89]\./.test(ip) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);
  if (!ipv4.every(vpn)) return "";
  return "⚠ Máy camera chỉ đưa ra địa chỉ của VPN / ứng dụng proxy (" + [...new Set(ipv4.map(addressLabel))].join(", ")
    + "), không có địa chỉ wifi thật. Tắt VPN hoặc app proxy (Shadowrocket, Clash, 1.1.1.1…) trên máy camera rồi thử lại.";
}

/** Nhãn địa chỉ: mạng nội bộ hiện 3 số đầu (192.168.137.x) để biết chung mạng không; IP công cộng che bớt. */
function addressLabel(address) {
  if (!address) return "ẩn";
  if (address.endsWith(".local")) return "mDNS";
  if (address.includes(":")) return "IPv6";
  if (/^(10|127)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(address)) {
    return address.split(".").slice(0, 3).concat("x").join(".");
  }
  return `${mask(address)}`;
}

function isIPv4(address) {
  return /^\d+\.\d+\.\d+\.\d+$/.test(address);
}

function countText(counts) {
  return Object.entries(counts).map(([k, n]) => `${k}×${n}`).join(", ") || "không có";
}

/** Che bớt IP công cộng khi hiện ra màn hình: 113.161.x.x */
function mask(ip) {
  return ip.split(".").slice(0, 2).concat("x", "x").join(".");
}
