// Theo dõi trạng thái một lệnh in và hiển thị thành chữ.

import { getJSON } from "./api.js";
import { sleep } from "./timing.js";

const POLL_MS = 2000;

function describe(job) {
  if (job.status === "pending") {
    return job.position > 1 ? `Đang chờ in, còn ${job.position - 1} tờ phía trước` : "Sắp tới lượt in";
  }
  if (job.status === "printing") return "Đang in…";
  if (job.status === "done") return "In xong rồi, nhớ chờ ảnh khô vài phút trước khi cắt nhé!";
  return `In lỗi: ${job.error ?? "không rõ"}. Báo người trông máy giúp nhé.`;
}

/** Cập nhật `element` tới khi in xong hoặc lỗi, hoặc khi signal bị hủy. */
export async function followPrintJob(jobId, element, signal) {
  while (!signal?.aborted) {
    try {
      const job = await getJSON(`/api/print/jobs/${jobId}`);
      element.textContent = describe(job);
      if (job.status === "done" || job.status === "failed") return job;
    } catch {
      element.textContent = "Không kiểm tra được trạng thái in";
    }
    await sleep(POLL_MS);
  }
  return null;
}
