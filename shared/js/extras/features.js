// Danh sách "Tính năng thêm". Tất cả mặc định TẮT; bật trong bảng Tính năng thêm.
// soon: đang làm, hiện mờ trong bảng và chưa bật được.
// where: nơi tính năng có tác dụng ("kiosk" = iPad + Canon, "guest" = trang chụp bằng điện thoại/iPad).

export const FEATURES = [
  { key: "pose_prompts", label: "Đề tạo dáng", hint: "Mỗi tấm hiện một đề tạo dáng ngẫu nhiên theo dịp", where: ["kiosk", "guest"] },
  { key: "fortune", label: "Câu chúc / quẻ trên ảnh", hint: "In một câu chúc ngẫu nhiên ở chân mỗi dải ảnh", where: ["kiosk", "guest"] },
  { key: "slideshow", label: "Trình chiếu trên TV", hint: "Mở trang /slideshow/ trên TV: ảnh mới tự hiện lên", where: ["kiosk"] },
  { key: "mosaic", label: "Tranh khảm cả buổi", hint: "Mở trang /mosaic/ trên TV: bức tranh lớn ghép từ ảnh khách, lớn dần mỗi lượt", where: ["kiosk"] },
  { key: "gesture", label: "Chụp bằng cử chỉ", hint: "Giơ tay chữ V hoặc ngón cái để chụp từng tấm", where: ["kiosk", "guest"] },
  { key: "face_stickers", label: "Sticker theo khuôn mặt", hint: "Nón lá, kính, râu… chọn ở bước chọn frame, tự bám theo mặt", where: ["guest"] },
  { key: "multi_angle", label: "Chụp nhiều góc", hint: "Máy đang xem làm camera phụ, cùng chụp một lúc, ra video xoay quanh khoảnh khắc", where: ["guest"] },
  { key: "background", label: "Thay nền", hint: "Chọn nền mới cho ảnh ở bước chọn frame", where: ["guest"] },
];

export const DEFAULT_EXTRAS = Object.freeze({
  occasion: "general",
  ...Object.fromEntries(FEATURES.map((feature) => [feature.key, false])),
});

/** Giữ đúng các khóa đã biết, kiểu dữ liệu đúng; khóa lạ bị bỏ. */
export function normalizeExtras(raw) {
  const result = { ...DEFAULT_EXTRAS };
  if (raw && typeof raw === "object") {
    if (typeof raw.occasion === "string") result.occasion = raw.occasion;
    for (const feature of FEATURES) if (typeof raw[feature.key] === "boolean") result[feature.key] = raw[feature.key];
  }
  return result;
}
