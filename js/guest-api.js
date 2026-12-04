// Các lời gọi API của chế độ điện thoại khách.

import { getJSON, postFile } from "/photobooth/shared/js/api.js";

export const guestApi = {
  config: () => getJSON("/photobooth/data/config.json"),
  frames: () => getJSON("/photobooth/data/frames.json"),
  submitPrint: (jpegBlob) => postFile("/api/guest/print", "image", jpegBlob, "final.jpg"),
  // Máy chủ tua nhanh video, lật gương nếu cần, tô màu phim nếu khách chọn, trả về MP4.
  processVideo: async (videoBlob, mirror, film = "none") => {
    const form = new FormData();
    form.append("video", videoBlob, "video");
    form.append("mirror", mirror ? "true" : "false");
    form.append("film", film);
    const response = await fetch("/api/guest/video", { method: "POST", body: form });
    if (!response.ok) throw new Error("Không xử lý được video");
    return response.blob();
  },
};
