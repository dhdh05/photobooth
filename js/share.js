// Lưu file về máy khách.
// Ưu tiên bảng chia sẻ của hệ điều hành (iPhone có mục "Lưu hình ảnh"/"Lưu video").
// Trình duyệt không hỗ trợ thì hiện link tải từng file.

export async function saveFiles(files, fallbackContainer) {
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: "Photobooth Tết" });
      return "shared";
    } catch (error) {
      if (error.name === "AbortError") return "cancelled";
      // Quá nặng hoặc bị từ chối: thử tách ảnh và video làm hai lần
      if (await shareInTwoParts(files)) return "shared";
    }
  }
  renderDownloadLinks(files, fallbackContainer);
  return "links";
}

async function shareInTwoParts(files) {
  const images = files.filter((file) => file.type.startsWith("image/") || file.type === "application/pdf");
  const videos = files.filter((file) => file.type.startsWith("video/"));
  try {
    for (const part of [images, videos]) {
      if (part.length && navigator.canShare?.({ files: part })) await navigator.share({ files: part });
    }
    return true;
  } catch {
    return false;
  }
}

function renderDownloadLinks(files, container) {
  container.innerHTML = "";
  for (const file of files) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.textContent = `Tải ${file.name}`;
    container.appendChild(link);
  }
}
