// Đổi ảnh ghép JPEG thành PDF một trang khổ 4×6 inch bằng jsPDF (nạp sẵn ở /vendor).
// Tờ khổ ngang (frame 1 ảnh lớn…) thì trang PDF cũng nằm ngang 6×4.

const PAGE_INCHES = [4, 6];

export async function jpegToPdf(jpegBlob) {
  const { jsPDF } = window.jspdf;
  const dataUrl = await blobToDataUrl(jpegBlob);
  const bitmap = await createImageBitmap(jpegBlob);
  const landscape = bitmap.width > bitmap.height;
  bitmap.close();
  const [w, h] = landscape ? [PAGE_INCHES[1], PAGE_INCHES[0]] : PAGE_INCHES;
  const doc = new jsPDF({ unit: "in", format: PAGE_INCHES, orientation: landscape ? "landscape" : "portrait" });
  doc.addImage(dataUrl, "JPEG", 0, 0, w, h);
  return doc.output("blob");
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
