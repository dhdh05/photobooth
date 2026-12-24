// Đề tạo dáng trên màn chụp: mỗi tấm một đề ngẫu nhiên theo dịp (khi bật trong Tính năng thêm).

import { pickPrompts } from "./occasions.js";

/** el: phần tử hiện đề. Tắt tính năng thì mọi hàm đều không làm gì. */
export function createPosePrompter(el, extras, shots) {
  const prompts = extras?.pose_prompts ? pickPrompts(extras.occasion, shots) : null;
  return {
    /** Hiện đề cho tấm thứ shot (đếm từ 1); trả về câu đề (hoặc null) để gửi cho máy xem từ xa. */
    show(shot) {
      if (!prompts) return null;
      el.textContent = prompts[shot - 1];
      el.hidden = false;
      el.style.animation = "none";
      void el.offsetWidth; // chạy lại hiệu ứng bật lên cho đề mới
      el.style.animation = "";
      return prompts[shot - 1];
    },
    hide() {
      el.hidden = true;
      el.textContent = "";
    },
  };
}
