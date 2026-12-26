// Gom frame theo nhóm (category) để hiện thành các tab. Nhóm lạ vẫn hiện, tên lấy nguyên từ JSON.

const KNOWN = [
  { key: "landscape", label: "Khổ ngang" },
  { key: "tuyen_chon", label: "Tuyển chọn" },
  { key: "christmas", label: "Giáng sinh" },
  { key: "tet", label: "Tết" },
  { key: "vietnam", label: "Việt Nam" },
  { key: "cartoon", label: "Cartoon" },
  { key: "space", label: "Vũ trụ" },
  { key: "pets", label: "Thú cưng" },
  { key: "ocean", label: "Biển xanh" },
  { key: "pixel", label: "Game pixel" },
  { key: "free-style", label: "Free-style" },
];

/** [{ key, label, frames }] theo thứ tự cố định, bỏ nhóm rỗng. */
export function groupFrames(frames) {
  const groups = new Map(KNOWN.map(({ key, label }) => [key, { key, label, frames: [] }]));
  for (const frame of frames) {
    const key = frame.category || "free-style";
    if (!groups.has(key)) groups.set(key, { key, label: key, frames: [] });
    groups.get(key).frames.push(frame);
  }
  return [...groups.values()].filter((group) => group.frames.length > 0);
}

export function framePreviewUrl(frame) {
  return `/photobooth/data/previews/${frame.name}.png`;
}
