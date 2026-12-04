// Không ai chạm vào màn hình trong một khoảng thời gian thì tải lại trang về màn chờ.

export function startIdleReset(seconds, onIdle = () => location.reload()) {
  let timer = null;
  const restart = () => {
    clearTimeout(timer);
    timer = setTimeout(onIdle, seconds * 1000);
  };
  const events = ["pointerdown", "keydown"];
  events.forEach((name) => window.addEventListener(name, restart, { passive: true }));
  restart();

  return function stop() {
    clearTimeout(timer);
    events.forEach((name) => window.removeEventListener(name, restart));
  };
}
