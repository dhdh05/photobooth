// Đếm ngược rồi tự kết thúc, hiện số giây còn lại.
// Chạm vào màn hình thì đếm lại từ đầu (người dùng vẫn đang thao tác).

const TICK_MS = 250;

/**
 * Trả về Promise xong khi hết giờ hoặc khi signal bị hủy.
 * message(giây) → dòng chữ hiển thị trong `label`.
 */
export function autoReturn(seconds, label, signal, message = (left) => `Tự quay về màn hình chính sau ${left} giây`) {
  return new Promise((resolve) => {
    let deadline = performance.now() + seconds * 1000;
    const restart = () => (deadline = performance.now() + seconds * 1000);

    const timer = setInterval(tick, TICK_MS);
    window.addEventListener("pointerdown", restart, { passive: true });
    signal?.addEventListener("abort", finish, { once: true });
    tick();

    function tick() {
      const left = Math.ceil((deadline - performance.now()) / 1000);
      if (left <= 0 || signal?.aborted) {
        finish();
        return;
      }
      label.textContent = message(left);
    }

    function finish() {
      clearInterval(timer);
      window.removeEventListener("pointerdown", restart);
      label.textContent = "";
      resolve();
    }
  });
}
