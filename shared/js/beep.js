// Tiếng bíp bằng Web Audio, không cần file âm thanh.
// Trình duyệt chỉ cho phát âm thanh sau lần chạm đầu tiên, nên gọi unlockAudio() trong sự kiện chạm.

let audioContext = null;

export function unlockAudio() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === "suspended") audioContext.resume();
}

export function beep({ frequency = 880, durationMs = 120 } = {}) {
  if (!audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.value = 0.2;
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + durationMs / 1000);
}
