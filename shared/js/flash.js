// Hiệu ứng nháy trắng giả đèn flash.

let element = null;

export function flash() {
  if (!element) {
    element = document.createElement("div");
    element.className = "flash";
    document.body.appendChild(element);
  }
  element.classList.add("on");
  requestAnimationFrame(() => requestAnimationFrame(() => element.classList.remove("on")));
}
