// Màn cảm ơn khi khách kết thúc. Trình duyệt không cho trang tự đóng tab,
// nên dừng ở đây; camera đã tắt từ trước.

import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";

export async function runThanks() {
  showScreen("thanks");
  await waitForClick(document.getElementById("guest-again"));
}
