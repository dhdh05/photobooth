// Đổi ảnh ghép JPEG thành PDF một trang khổ 4×6 inch bằng jsPDF (nạp sẵn ở /vendor).

const PAGE_INCHES = [4, 6];

export async function jpegToPdf(jpegBlob) {
  const { jsPDF } = window.jspdf;
  const dataUrl = await blobToDataUrl(jpegBlob);
  const doc = new jsPDF({ unit: "in", format: PAGE_INCHES, orientation: "portrait" });
  doc.addImage(dataUrl, "JPEG", 0, 0, PAGE_INCHES[0], PAGE_INCHES[1]);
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
