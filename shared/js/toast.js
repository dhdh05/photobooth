// Thông báo nhỏ hiện vài giây ở cạnh dưới màn hình.

const DEFAULT_MS = 3000;

export function showToast(message, durationMs = DEFAULT_MS) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), durationMs);
}
