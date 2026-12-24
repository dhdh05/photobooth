// Hàng chọn sticker trên màn chụp (chọn được nhiều cái). Nhớ lựa chọn trên máy này.

import { STICKERS } from "./stickers.js";

const STORAGE_KEY = "photobooth.stickers";
const DEFAULT = ["kinh"];

export function createStickerPicker(container) {
  let selected = load();
  container.replaceChildren(...STICKERS.map((sticker) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "extras-chip";
    chip.textContent = sticker.label;
    chip.dataset.key = sticker.key;
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => {
      selected = selected.includes(sticker.key) ? selected.filter((k) => k !== sticker.key) : [...selected, sticker.key];
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(selected)); } catch { /* chặn lưu */ }
      render();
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
  container.hidden = false;
  return {
    keys: () => selected,
    hide: () => { container.hidden = true; },
  };
}

function load() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(value)) return value.filter((key) => STICKERS.some((s) => s.key === key));
  } catch { /* dùng mặc định */ }
  return DEFAULT;
}
