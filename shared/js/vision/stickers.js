// Sticker tự vẽ bám theo khuôn mặt: nón lá, kính râm, râu, tai thỏ, vương miện, má hồng.
// Mỗi sticker vẽ trong hệ tọa độ của khuôn mặt: gốc ở giữa hai mắt, trục x theo đường nối hai mắt,
// đơn vị e = khoảng cách giữa hai mắt (mặt to/nhỏ, nghiêng bao nhiêu sticker cũng theo).

export const STICKERS = [
  { key: "non_la", label: "Nón lá" },
  { key: "kinh", label: "Kính râm" },
  { key: "rau", label: "Râu" },
  { key: "tai_tho", label: "Tai thỏ" },
  { key: "vuong_mien", label: "Vương miện" },
  { key: "ma_hong", label: "Má hồng" },
];

// Chỉ số điểm trên lưới mặt 478 điểm của MediaPipe Face Landmarker
const P = { eyeROut: 33, eyeRIn: 133, eyeLIn: 362, eyeLOut: 263, noseTip: 1, lipTop: 0, forehead: 10, chin: 152, cheekR: 50, cheekL: 280 };

/** Hình học khuôn mặt (pixel) từ landmarks chuẩn hóa 0..1. */
export function faceGeometry(landmarks, width, height) {
  const at = (i) => ({ x: landmarks[i].x * width, y: landmarks[i].y * height });
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const eyeR = mid(at(P.eyeROut), at(P.eyeRIn));
  const eyeL = mid(at(P.eyeLIn), at(P.eyeLOut));
  const center = mid(eyeR, eyeL);
  const angle = Math.atan2(eyeL.y - eyeR.y, eyeL.x - eyeR.x);
  const e = Math.hypot(eyeL.x - eyeR.x, eyeL.y - eyeR.y);
  // Đổi một điểm sang hệ tọa độ của mặt (đơn vị e)
  const local = (point) => {
    const dx = point.x - center.x, dy = point.y - center.y;
    const cos = Math.cos(-angle), sin = Math.sin(-angle);
    return { x: (dx * cos - dy * sin) / e, y: (dx * sin + dy * cos) / e };
  };
  return {
    center, angle, e,
    forehead: local(at(P.forehead)), chin: local(at(P.chin)), noseTip: local(at(P.noseTip)), lipTop: local(at(P.lipTop)),
    cheekR: local(at(P.cheekR)), cheekL: local(at(P.cheekL)),
  };
}

/** Vẽ các sticker đã chọn cho mọi khuôn mặt. */
export function drawStickers(ctx, faces, keys, width, height) {
  for (const landmarks of faces) {
    const face = faceGeometry(landmarks, width, height);
    if (face.e < 8) continue; // mặt quá nhỏ/xa: bỏ qua
    ctx.save();
    ctx.translate(face.center.x, face.center.y);
    ctx.rotate(face.angle);
    ctx.scale(face.e, face.e);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const key of keys) DRAWERS[key]?.(ctx, face);
    ctx.restore();
  }
}

const DRAWERS = {
  non_la(ctx, face) {
    const baseY = face.forehead.y + 0.25;
    const apex = { x: 0, y: baseY - 1.55 };
    const half = 1.75;
    const cone = new Path2D();
    cone.moveTo(-half, baseY);
    cone.quadraticCurveTo(0, baseY + 0.22, half, baseY);
    cone.lineTo(apex.x, apex.y);
    cone.closePath();
    const gradient = ctx.createLinearGradient(-half, 0, half, 0);
    gradient.addColorStop(0, "#d9b46a");
    gradient.addColorStop(0.55, "#f2d79b");
    gradient.addColorStop(1, "#c99f55");
    ctx.fillStyle = gradient;
    ctx.fill(cone);
    ctx.strokeStyle = "#a8803e";
    ctx.lineWidth = 0.035;
    for (let i = 1; i <= 4; i += 1) { // vòng nan
      const t = i / 5;
      const y = apex.y + (baseY - apex.y) * t;
      const w = half * t;
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.quadraticCurveTo(0, y + 0.12 * t, w, y);
      ctx.stroke();
    }
    ctx.stroke(cone);
    ctx.strokeStyle = "#d1453b"; // quai đỏ
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-0.95, baseY + 0.05);
    ctx.quadraticCurveTo(-0.9, face.chin.y - 0.05, 0, face.chin.y - 0.02);
    ctx.quadraticCurveTo(0.9, face.chin.y - 0.05, 0.95, baseY + 0.05);
    ctx.stroke();
  },

  kinh(ctx) {
    const lens = (cx) => {
      const path = new Path2D();
      path.roundRect(cx - 0.42, -0.3, 0.84, 0.6, 0.22);
      return path;
    };
    const left = lens(-0.5), right = lens(0.5);
    const gradient = ctx.createLinearGradient(0, -0.3, 0, 0.3);
    gradient.addColorStop(0, "#3c3f52");
    gradient.addColorStop(1, "#11121a");
    ctx.fillStyle = gradient;
    ctx.fill(left);
    ctx.fill(right);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 0.07;
    ctx.stroke(left);
    ctx.stroke(right);
    ctx.beginPath(); // cầu kính + gọng
    ctx.moveTo(-0.08, -0.12); ctx.quadraticCurveTo(0, -0.2, 0.08, -0.12);
    ctx.moveTo(-0.92, -0.15); ctx.lineTo(-1.18, -0.22);
    ctx.moveTo(0.92, -0.15); ctx.lineTo(1.18, -0.22);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)"; // vệt sáng
    for (const cx of [-0.5, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(cx - 0.18, -0.12, 0.12, 0.05, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  rau(ctx, face) {
    const y = (face.noseTip.y + face.lipTop.y) / 2 + 0.04;
    ctx.fillStyle = "#2b1d16";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, y - 0.04);
      ctx.bezierCurveTo(side * 0.25, y - 0.16, side * 0.55, y - 0.05, side * 0.62, y + 0.06);
      ctx.bezierCurveTo(side * 0.72, y + 0.02, side * 0.78, y - 0.1, side * 0.7, y - 0.18); // ria cong lên
      ctx.bezierCurveTo(side * 0.86, y - 0.06, side * 0.78, y + 0.16, side * 0.6, y + 0.14);
      ctx.bezierCurveTo(side * 0.4, y + 0.12, side * 0.2, y + 0.06, 0, y + 0.06);
      ctx.closePath();
      ctx.fill();
    }
  },

  tai_tho(ctx, face) {
    const baseY = face.forehead.y + 0.15;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.45, baseY);
      ctx.rotate(side * 0.18);
      ctx.fillStyle = "#fbfbfb";
      ctx.strokeStyle = "#d8d8d8";
      ctx.lineWidth = 0.04;
      ctx.beginPath();
      ctx.ellipse(0, -0.75, 0.24, 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f6a9bf";
      ctx.beginPath();
      ctx.ellipse(0, -0.72, 0.12, 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },

  vuong_mien(ctx, face) {
    const baseY = face.forehead.y + 0.05;
    const w = 0.9, h = 0.78;
    const crown = new Path2D();
    crown.moveTo(-w, baseY);
    crown.lineTo(-w, baseY - h * 0.55);
    crown.lineTo(-w * 0.5, baseY - h * 0.2);
    crown.lineTo(0, baseY - h);
    crown.lineTo(w * 0.5, baseY - h * 0.2);
    crown.lineTo(w, baseY - h * 0.55);
    crown.lineTo(w, baseY);
    crown.closePath();
    const gradient = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    gradient.addColorStop(0, "#ffe27a");
    gradient.addColorStop(1, "#e0a520");
    ctx.fillStyle = gradient;
    ctx.fill(crown);
    ctx.strokeStyle = "#b07c12";
    ctx.lineWidth = 0.04;
    ctx.stroke(crown);
    const gems = [[-w, baseY - h * 0.55, "#e84a5f"], [0, baseY - h, "#3fa7f5"], [w, baseY - h * 0.55, "#e84a5f"], [0, baseY - 0.16, "#4cc38a"]];
    for (const [x, y, color] of gems) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  ma_hong(ctx, face) {
    for (const cheek of [face.cheekR, face.cheekL]) {
      const gradient = ctx.createRadialGradient(cheek.x, cheek.y, 0, cheek.x, cheek.y, 0.32);
      gradient.addColorStop(0, "rgba(255, 105, 140, 0.55)");
      gradient.addColorStop(1, "rgba(255, 105, 140, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cheek.x, cheek.y, 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};
