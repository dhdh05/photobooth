// Nút phải nhấn giữ một lúc mới kích hoạt, chống chạm nhầm mà không cần popup xác nhận.
// Trong lúc giữ, biến CSS --hold-progress chạy từ 0 tới 1 để vẽ vòng tròn đầy dần.
//
//   const stop = holdToConfirm(button, 1500, () => cancel());
//   stop();   // gỡ sự kiện khi rời màn hình

export function holdToConfirm(button, holdMs, onConfirm) {
  let start = null;
  let frame = null;

  function reset() {
    start = null;
    cancelAnimationFrame(frame);
    button.classList.remove("holding");
    button.style.setProperty("--hold-progress", "0");
  }

  function tick(now) {
    const progress = Math.min(1, (now - start) / holdMs);
    button.style.setProperty("--hold-progress", String(progress));
    if (progress >= 1) {
      reset();
      onConfirm();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function onDown(event) {
    event.preventDefault(); // không để iPad hiện menu chạm-giữ
    button.setPointerCapture?.(event.pointerId);
    start = performance.now();
    button.classList.add("holding");
    frame = requestAnimationFrame(tick);
  }

  const onContextMenu = (event) => event.preventDefault();
  button.addEventListener("pointerdown", onDown);
  button.addEventListener("pointerup", reset);
  button.addEventListener("pointercancel", reset);
  button.addEventListener("pointerleave", reset);
  button.addEventListener("contextmenu", onContextMenu);
  reset();

  return () => {
    reset();
    button.removeEventListener("pointerdown", onDown);
    button.removeEventListener("pointerup", reset);
    button.removeEventListener("pointercancel", reset);
    button.removeEventListener("pointerleave", reset);
    button.removeEventListener("contextmenu", onContextMenu);
  };
}
