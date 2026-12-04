// Quay video trong lúc chụp bằng MediaRecorder. Ưu tiên MP4 (iPhone), không có thì dùng WebM.

const CANDIDATE_TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  return CANDIDATE_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function startRecording(stream) {
  const mimeType = pickMimeType();
  if (mimeType === null) return null; // trình duyệt không hỗ trợ quay

  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
  recorder.start(1000);

  return {
    stop() {
      return new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
        recorder.stop();
      });
    },
  };
}
