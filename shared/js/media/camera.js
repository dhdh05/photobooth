// Mở camera điện thoại. Cần HTTPS, nếu không trình duyệt sẽ chặn.

const IDEAL_WIDTH = 1920;
const IDEAL_HEIGHT = 1080;

export async function openCamera(facingMode) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Trình duyệt chặn camera. Trang cần mở bằng https://");
  }
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode,
      width: { ideal: IDEAL_WIDTH },
      height: { ideal: IDEAL_HEIGHT },
      frameRate: { ideal: 30 },
    },
  });
}

export function stopCamera(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}
