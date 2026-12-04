// Popup dùng chung. Đóng bằng nút X, chạm ra ngoài, phím Esc, hoặc tự đóng khi hết giờ.
// Vòng tròn quanh nút X cho biết còn bao nhiêu giây.
//
//   const popup = openModal(contentElement, { seconds: 15 });
//   const reason = await popup.closed;   // "close" | "backdrop" | "escape" | "timeout" | "programmatic"
//   popup.close();                        // đóng từ code (vd điện thoại đã kết nối)

const RING_RADIUS = 22;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const TICK_MS = 250;

export function openModal(content, { seconds = null } = {}) {
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  const box = document.createElement("div");
  box.className = "modal";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  const closeButton = createCloseButton(seconds !== null);
  box.append(closeButton, content);
  backdrop.appendChild(box);
  document.body.appendChild(backdrop);

  let resolveClosed;
  const closed = new Promise((resolve) => (resolveClosed = resolve));
  let timer = null;

  function close(reason = "programmatic") {
    if (!backdrop.isConnected) return;
    clearInterval(timer);
    document.removeEventListener("keydown", onKey);
    backdrop.remove();
    resolveClosed(reason);
  }

  function onKey(event) {
    if (event.key === "Escape") close("escape");
  }

  closeButton.addEventListener("click", () => close("close"));
  backdrop.addEventListener("click", (event) => event.target === backdrop && close("backdrop"));
  document.addEventListener("keydown", onKey);

  if (seconds !== null) {
    const deadline = performance.now() + seconds * 1000;
    const tick = () => {
      const left = Math.max(0, (deadline - performance.now()) / 1000);
      updateRing(closeButton, left / seconds);
      if (left <= 0) close("timeout");
    };
    timer = setInterval(tick, TICK_MS);
    tick();
  }

  return { closed, close };
}

function createCloseButton(withRing) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "modal-close";
  button.setAttribute("aria-label", "Đóng");
  button.innerHTML = `
    <svg viewBox="0 0 52 52" aria-hidden="true">
      ${withRing ? `<circle class="ring-track" cx="26" cy="26" r="${RING_RADIUS}" fill="none" stroke-width="3"/>
      <circle class="ring" cx="26" cy="26" r="${RING_RADIUS}" fill="none" stroke-width="3" stroke-linecap="round"
              stroke-dasharray="${RING_LENGTH}" stroke-dashoffset="0" transform="rotate(-90 26 26)"/>` : ""}
      <path class="cross" d="M20 20 L32 32 M32 20 L20 32" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  return button;
}

function updateRing(button, fraction) {
  const ring = button.querySelector(".ring");
  if (ring) ring.style.strokeDashoffset = String(RING_LENGTH * (1 - fraction));
}
