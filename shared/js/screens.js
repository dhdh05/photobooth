// Chuyển màn hình: chỉ hiện <section data-screen="..."> được chọn.

export function showScreen(name) {
  for (const section of document.querySelectorAll("[data-screen]")) {
    section.hidden = section.dataset.screen !== name;
  }
}

/** Chờ người dùng bấm một trong các nút, trả về phần tử nút được bấm. */
export function waitForClick(...buttons) {
  return new Promise((resolve) => {
    const onClick = (event) => {
      buttons.forEach((button) => button.removeEventListener("click", onClick));
      resolve(event.currentTarget);
    };
    buttons.forEach((button) => button.addEventListener("click", onClick));
  });
}
