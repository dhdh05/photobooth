// Màn chọn ảnh trên điện thoại, dùng lại lưới chọn chung.

import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { createSelectGrid } from "/photobooth/shared/js/select-grid.js";

export async function runSelect(shotUrls, picksNeeded) {
  const count = document.getElementById("guest-select-count");
  const next = document.getElementById("guest-select-next");

  const update = (picks) => {
    count.textContent = `Đã chọn ${picks.length}/${picksNeeded}`;
    next.disabled = picks.length !== picksNeeded;
  };
  const grid = createSelectGrid(document.getElementById("guest-select-grid"), shotUrls, picksNeeded, update);
  update([]);

  showScreen("select");
  await waitForClick(next);
  return grid.getPicks();
}
