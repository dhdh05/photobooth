// Bảng "Tính năng thêm": chọn dịp và bật/tắt từng tính năng. Đổi là lưu ngay.

import { openModal } from "/photobooth/shared/js/modal.js";
import { showToast } from "/photobooth/shared/js/toast.js";
import { FEATURES } from "./features.js";
import { OCCASIONS } from "./occasions.js";

/**
 * @param {{ load(): Promise<object>, save(extras): Promise<object> }} store
 * @param {"kiosk"|"guest"} where  chỉ hiện các tính năng dùng được ở đây
 * @param {(extras) => void} [onChange]
 * @param {{ label: string, hint?: string, run(): void }[]} [actions]  nút thao tác thêm ở cuối bảng (vd clip tổng kết)
 */
export async function openExtrasPanel(store, where, onChange = () => {}, actions = []) {
  let extras = await store.load();
  const root = document.createElement("div");
  root.className = "extras-panel";
  root.innerHTML = `
    <h2>Tính năng thêm</h2>
    <p class="hint">Mặc định đều tắt. Bật cái nào thì cái đó mới có tác dụng.</p>
    <h3>Dịp</h3>
    <div class="extras-occasions" role="radiogroup" aria-label="Dịp"></div>
    <div class="extras-list"></div>
    <div class="extras-actions"></div>`;

  const occasions = root.querySelector(".extras-occasions");
  for (const occasion of OCCASIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "extras-chip";
    chip.dataset.key = occasion.key;
    chip.setAttribute("role", "radio");
    chip.textContent = occasion.label;
    chip.addEventListener("click", () => update({ occasion: occasion.key }));
    occasions.appendChild(chip);
  }

  const list = root.querySelector(".extras-list");
  for (const feature of FEATURES.filter((f) => f.where.includes(where))) {
    const row = document.createElement("label");
    row.className = "extras-row";
    row.innerHTML = `<span><strong></strong><small></small></span><input type="checkbox" role="switch">`;
    row.querySelector("strong").textContent = feature.label;
    row.querySelector("small").textContent = feature.hint;
    const input = row.querySelector("input");
    input.dataset.key = feature.key;
    if (feature.soon) {
      input.disabled = true;
      row.classList.add("soon");
      row.querySelector("strong").textContent += " (sắp có)";
    }
    input.addEventListener("change", () => update({ [feature.key]: input.checked }));
    list.appendChild(row);
  }

  const actionBox = root.querySelector(".extras-actions");
  for (const action of actions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn secondary";
    button.textContent = action.label;
    button.title = action.hint ?? "";
    button.addEventListener("click", () => {
      popup.close();
      action.run();
    });
    actionBox.appendChild(button);
  }

  const render = () => {
    for (const chip of occasions.children) {
      const active = chip.dataset.key === extras.occasion;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-checked", String(active));
    }
    for (const input of list.querySelectorAll("input")) input.checked = !input.disabled && Boolean(extras[input.dataset.key]);
  };

  async function update(change) {
    const previous = extras;
    extras = { ...extras, ...change };
    render();
    try {
      extras = await store.save(extras);
      onChange(extras);
    } catch (error) {
      extras = previous; // lưu hỏng: trả lại như cũ
      showToast(error.message, 4000);
    }
    render();
  }

  render();
  const popup = openModal(root);
  await popup.closed;
  return extras;
}
