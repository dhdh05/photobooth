// Nạp MediaPipe (chạy ngay trong trình duyệt, không gửi ảnh đi đâu) và các mô hình.
// Thư viện + WASM nằm sẵn trong /vendor/mediapipe. Mô hình: ưu tiên file đã tải sẵn trong
// /vendor/mediapipe/models (chạy tools/download_models.py), không có thì tải từ máy chủ Google.

const VENDOR = "/photobooth/vendor/mediapipe";
const REMOTE = "https://storage.googleapis.com/mediapipe-models";

export const MODELS = {
  gesture: { file: "gesture_recognizer.task", remote: `${REMOTE}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task` },
  face: { file: "face_landmarker.task", remote: `${REMOTE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task` },
  segment: { file: "selfie_segmenter.tflite", remote: `${REMOTE}/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite` },
};

let libraryPromise = null;
const tasks = new Map();

function library() {
  libraryPromise ??= (async () => {
    const vision = await import(`${VENDOR}/vision_bundle.mjs`);
    const fileset = await vision.FilesetResolver.forVisionTasks(`${VENDOR}/wasm`);
    return { vision, fileset };
  })().catch((error) => {
    libraryPromise = null; // lần sau thử lại
    throw new Error(`Không tải được bộ nhận diện (${error.message})`);
  });
  return libraryPromise;
}

/** Tải mô hình về dạng bytes: file cục bộ trước, máy chủ Google sau. */
async function modelBuffer(model) {
  for (const url of [`${VENDOR}/models/${model.file}`, model.remote]) {
    try {
      const response = await fetch(url);
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
    } catch { /* thử nguồn tiếp theo */ }
  }
  throw new Error("Không tải được mô hình nhận diện. Cần internet, hoặc tải sẵn mô hình về máy (tools/download_models.py).");
}

/**
 * Tạo (một lần) một bộ nhận diện. kind: "gesture" | "face" (video) | "faceImage" (ảnh tĩnh) | "segment".
 * GPU nếu được, hỏng thì chạy CPU.
 */
export function visionTask(kind) {
  if (!tasks.has(kind)) {
    const promise = (async () => {
      const { vision, fileset } = await library();
      const modelAssetBuffer = await modelBuffer(MODELS[kind === "faceImage" ? "face" : kind]);
      const make = (delegate) => {
        const baseOptions = { modelAssetBuffer, delegate };
        if (kind === "gesture") return vision.GestureRecognizer.createFromOptions(fileset, { baseOptions, runningMode: "VIDEO", numHands: 4 });
        if (kind === "face") return vision.FaceLandmarker.createFromOptions(fileset, { baseOptions, runningMode: "VIDEO", numFaces: 6 });
        if (kind === "faceImage") return vision.FaceLandmarker.createFromOptions(fileset, { baseOptions, runningMode: "IMAGE", numFaces: 6 });
        return vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
        });
      };
      // Tách nền chạy CPU: mặt nạ GPU phải đọc lại qua WebGL, nhiều máy (Chrome trên Windows, Safari)
      // báo lỗi "reading 'activeTexture'". Mô hình selfie rất nhẹ, ảnh tĩnh nên CPU vẫn nhanh.
      if (kind === "segment") return make("CPU");
      try {
        return await make("GPU");
      } catch {
        return make("CPU");
      }
    })();
    promise.catch(() => tasks.delete(kind)); // lỗi: lần sau thử lại
    tasks.set(kind, promise);
  }
  return tasks.get(kind);
}

/** Dấu thời gian tăng dần cho chế độ VIDEO (MediaPipe bắt buộc tăng dần, dù gọi từ nhiều nơi). */
let lastTimestamp = 0;
export function nextTimestamp() {
  lastTimestamp = Math.max(lastTimestamp + 1, Math.round(performance.now()));
  return lastTimestamp;
}
