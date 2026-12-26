// Ô nhập mã 6 số của máy xem: chỉ giữ chữ số; bấm "Xem", nhấn Enter hoặc gõ đủ 6 số là vào.

import { waitForClick } from "/photobooth/shared/js/screens.js";
import { CODE_LENGTH, isValidCode } from "./protocol.js";

export function createCodeForm() {
  const form = document.getElementById("viewer-form");
  const input = document.getElementById("viewer-code");
  const join = document.getElementById("viewer-join");
  const progress = document.getElementById("viewer-progress");
  const error = document.getElementById("viewer-error");
  const diag = document.getElementById("viewer-details");

  return {
    /** Hiện ô nhập, chờ tới khi có mã hợp lệ. */
    async ask() {
      form.hidden = false;
      join.disabled = false;
      progress.textContent = "";
      input.focus();
      for (;;) {
        await waitForEntry(input, join);
        error.textContent = "";
        const code = input.value.replace(/\D/g, "");
        if (isValidCode(code)) return code;
        error.textContent = `Mã gồm ${CODE_LENGTH} chữ số, xem trên máy đang làm camera`;
      }
    },
    /** Đang kết nối: khóa nút, hiện tiến độ, xóa lỗi cũ. */
    busy(code) {
      form.hidden = false;
      input.value = code;
      join.disabled = true;
      error.textContent = "";
      diag.parentElement.hidden = true;
    },
    progress(text) { progress.textContent = text; },
    /** Báo lỗi, kèm chi tiết kỹ thuật nếu có. */
    fail(message, details = "", help = false) {
      document.getElementById("viewer-help").hidden = !help; // cách khắc phục khi wifi công cộng chặn kết nối
      progress.textContent = "";
      error.textContent = message;
      diag.textContent = details;
      diag.parentElement.hidden = !details;
    },
    hide() { form.hidden = true; },
  };
}

function waitForEntry(input, join) {
  return new Promise((resolve) => {
    const controller = new AbortController();
    const done = () => {
      controller.abort();
      resolve();
    };
    input.addEventListener("input", () => {
      const digits = input.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
      if (digits !== input.value) input.value = digits;
      if (digits.length === CODE_LENGTH) done();
    }, { signal: controller.signal });
    input.addEventListener("keydown", (event) => { if (event.key === "Enter") done(); }, { signal: controller.signal });
    join.addEventListener("click", done, { signal: controller.signal });
  });
}
