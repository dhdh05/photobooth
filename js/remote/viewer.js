// Chế độ máy xem: nhập mã (hoặc mở link trong mã QR), xem trực tiếp máy camera, điều khiển từ xa,
// và tự làm ảnh riêng khi máy camera chụp xong. Mất kết nối thì quay lại ô nhập mã.

import { showScreen } from "/photobooth/shared/js/screens.js";
import { keepScreenOn } from "/photobooth/shared/js/media/wake-lock.js";
import { connectToCamera } from "./camera-link.js";
import { createCodeForm } from "./code-form.js";
import { createLiveView } from "./live-view.js";
import { isValidCode } from "./protocol.js";
import { createShotOffer } from "./shot-offer.js";
import { createAngleCamera } from "./angle-camera.js";

export async function runViewer(initialCode) {
  const form = createCodeForm();
  const live = createLiveView();
  const offer = createShotOffer();
  const angle = createAngleCamera();
  const onMessage = (message) => {
    if (message.type === "state") angle.setAvailable(Boolean(message.multiAngle));
    return offer.handle(message) || angle.handle(message) || live.handle(message);
  };
  showScreen("viewer");

  let code = isValidCode(initialCode ?? "") ? initialCode : null;
  for (;;) {
    code ??= await form.ask();
    const local = form.wantsLocal();
    form.busy(code);
    try {
      const link = await connectToCamera(code, { onProgress: form.progress, onMessage, onStream: live.setStream, local });
      history.replaceState(null, "", `?view=${code}`); // tải lại trang (hết giờ tự làm ảnh) thì vào lại đúng phòng
      form.hide();
      live.show(link.send);
      angle.setSend(link.send);
      const releaseWake = await keepScreenOn();
      const reason = await link.closed;
      releaseWake();
      angle.stop();
      live.hide();
      form.fail(reason);
      code = null;
    } catch (error) {
      form.fail(error.message, error.details, error.help);
      code = null;
    }
  }
}
