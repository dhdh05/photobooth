// Gọi API của máy chủ. Lỗi trả về được đổi thành Error có thông báo tiếng Việt.

async function handle(response) {
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof body.detail === "string" ? body.detail : "Có lỗi xảy ra, thử lại nhé";
    throw new Error(detail);
  }
  return body;
}

export async function getJSON(url) {
  return handle(await fetch(url, { cache: "no-store" }));
}

export async function postJSON(url, data = {}) {
  return handle(
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
}

export async function postFile(url, fieldName, blob, filename) {
  const form = new FormData();
  form.append(fieldName, blob, filename);
  return handle(await fetch(url, { method: "POST", body: form }));
}

export async function putJSON(url, data = {}) {
  return handle(
    await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
}
