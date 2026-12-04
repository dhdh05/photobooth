// Giữ màn hình sáng trong 90 giây chụp, để điện thoại không tự khóa làm ngắt quay video.

export async function keepScreenOn() {
  try {
    const lock = await navigator.wakeLock?.request("screen");
    return () => lock?.release();
  } catch {
    return () => {};
  }
}
