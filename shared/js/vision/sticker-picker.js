// Hàng chọn sticker ở màn chọn frame (chọn được nhiều cái, bấm lại để bỏ). Mặc định không có sticker nào.

import { STICKERS } from "./stickers.js";

/** keys: danh sách đang chọn; onChange(keysMới) mỗi lần bấm. */
export function createStickerPicker(container, keys, onChange) {
  let selected = [...keys];
  container.replaceChildren(...STICKERS.map((sticker) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.dataset.key = sticker.key;
    chip.textContent = sticker.label;
    chip.addEventListener("click", () => {
      selected = selected.includes(sticker.key) ? selected.filter((k) => k !== sticker.key) : [...selected, sticker.key];
      render();
      onChange(selected);
    });
    return chip;
  }));
  const render = () => {
    for (const chip of container.children) {
      const on = selected.includes(chip.dataset.key);
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", String(on));
    }
  };
  render();
}
