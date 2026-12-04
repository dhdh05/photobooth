// Nhắc xoay ngang điện thoại khi camera đang cho hình dọc:
// cắt khung ngang 3:2 từ hình dọc sẽ mất rất nhiều phần trên và dưới.

export function watchOrientation(video, hintElement, aspect) {
  const update = () => {
    const portrait = video.videoHeight > video.videoWidth;
    hintElement.hidden = !(portrait && aspect > 1);
  };
  video.addEventListener("resize", update);
  video.addEventListener("loadedmetadata", update);
  update();
  return () => {
    video.removeEventListener("resize", update);
    video.removeEventListener("loadedmetadata", update);
  };
}
