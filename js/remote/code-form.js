// Ô nhập mã 6 số của máy xem: chỉ giữ chữ số; bấm "Xem", nhấn Enter hoặc gõ đủ 6 số là vào.

import { waitForClick } from "/photobooth/shared/js/screens.js";
import { CODE_LENGTH, isValidCode } from "./protocol.js";

const LOCAL_KEY = "photobooth.viewer.local"; // đã chọn "qua mạng nội bộ" một lần thì lần sau tự dùng

export function createCodeForm() {
  const form = document.getElementById("viewer-form");
  const input = document.getElementById("viewer-code");
  const join = document.getElementById("viewer-join");
  const progress = document.getElementById("viewer-progress");
  const error = document.getElementById("viewer-error");
  const diag = document.getElementById("viewer-details");
  const local = document.getElementById("viewer-local");
  const retryLocal = document.getElementById("viewer-retry-local");

  return {
    /** Hiện ô nhập, chờ tới khi có mã hợp lệ. */
    async ask() {
      form.hidden = false;
      join.disabled = false;
      progress.textContent = "";
      input.focus();
      for (;;) {
        const how = await waitForEntry(input, join, local.hidden ? null : retryLocal);
        if (how === "local") {
          try { localStorage.setItem(LOCAL_KEY, "1"); } catch { /* chặn lưu: chỉ dùng cho lần này */ }
          this.localOnce = true;
        }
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
      local.hidden = true;
      document.getElementById("viewer-help").hidden = true;
    },
    /** Có xin quyền camera để dùng đường mạng nội bộ không (đã chọn trước đây, hoặc vừa bấm nút). */
    wantsLocal() {
      const once = this.localOnce;
      this.localOnce = false;
      try { return once || localStorage.getItem(LOCAL_KEY) === "1"; } catch { return once; }
    },
    progress(text) { progress.textContent = text; },
    /** Báo lỗi, kèm chi tiết kỹ thuật nếu có. */
    fail(message, details = "", help = false) {
      document.getElementById("viewer-help").hidden = !help; // cách khắc phục khi wifi công cộng chặn kết nối
      local.hidden = !help || !navigator.mediaDevices?.getUserMedia; // thử lại qua mạng nội bộ
      progress.textContent = "";
      error.textContent = message;
      diag.textContent = details;
      diag.parentElement.hidden = !details;
    },
    hide() { form.hidden = true; },
  };
}

function waitForEntry(input, join, retryLocal) {
  return new Promise((resolve) => {
    const controller = new AbortController();
    const done = (how = "code") => {
      controller.abort();
      resolve(how);
    };
    retryLocal?.addEventListener("click", () => done("local"), { signal: controller.signal });
    input.addEventListener("input", () => {
      const digits = input.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
      if (digits !== input.value) input.value = digits;
      if (digits.length === CODE_LENGTH) done();
    }, { signal: controller.signal });
    input.addEventListener("keydown", (event) => { if (event.key === "Enter") done(); }, { signal: controller.signal });
    join.addEventListener("click", () => done(), { signal: controller.signal });
  });
}
