// Áp bảng màu 3D (LUT) lên điểm ảnh, nội suy 3 chiều giữa 8 ô gần nhất (giống Pillow Color3DLUT).

export function applyLut(imageData, table, size) {
  const data = imageData.data;
  const max = size - 1;
  const scale = max / 255;
  const stride = size; // đỏ chạy nhanh nhất: index = ((b*size + g)*size + r)*3
  for (let i = 0; i < data.length; i += 4) {
    const rf = data[i] * scale;
    const gf = data[i + 1] * scale;
    const bf = data[i + 2] * scale;
    const r0 = Math.min(Math.floor(rf), max - 1);
    const g0 = Math.min(Math.floor(gf), max - 1);
    const b0 = Math.min(Math.floor(bf), max - 1);
    const dr = rf - r0;
    const dg = gf - g0;
    const db = bf - b0;
    const base = ((b0 * stride + g0) * stride + r0) * 3;
    const R = 3;
    const G = stride * 3;
    const B = stride * stride * 3;
    for (let c = 0; c < 3; c += 1) {
      const c000 = table[base + c];
      const c100 = table[base + R + c];
      const c010 = table[base + G + c];
      const c110 = table[base + G + R + c];
      const c001 = table[base + B + c];
      const c101 = table[base + B + R + c];
      const c011 = table[base + B + G + c];
      const c111 = table[base + B + G + R + c];
      const x00 = c000 + (c100 - c000) * dr;
      const x10 = c010 + (c110 - c010) * dr;
      const x01 = c001 + (c101 - c001) * dr;
      const x11 = c011 + (c111 - c011) * dr;
      const y0 = x00 + (x10 - x00) * dg;
      const y1 = x01 + (x11 - x01) * dg;
      data[i + c] = y0 + (y1 - y0) * db;
    }
  }
  return imageData;
}
