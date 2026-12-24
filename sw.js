// Lưu sẵn app để chạy offline: lần đầu mở cần mạng, các lần sau không cần.
const CACHE = "photobooth-7cc913e6a0";
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(["/photobooth/", "/photobooth/data/config.json", "/photobooth/data/frames.json", "/photobooth/frame.css", "/photobooth/guest.css", "/photobooth/index.html", "/photobooth/js/file-bundle.js", "/photobooth/js/guest-api.js", "/photobooth/js/main.js", "/photobooth/js/pdf.js", "/photobooth/js/recorder.js", "/photobooth/js/remote/camera-link.js", "/photobooth/js/remote/code-form.js", "/photobooth/js/remote/diagnose.js", "/photobooth/js/remote/edit-session.js", "/photobooth/js/remote/host.js", "/photobooth/js/remote/live-view.js", "/photobooth/js/remote/protocol.js", "/photobooth/js/remote/qr.js", "/photobooth/js/remote/share-panel.js", "/photobooth/js/remote/shot-inbox.js", "/photobooth/js/remote/shot-offer.js", "/photobooth/js/remote/viewer.js", "/photobooth/js/screens/frame.js", "/photobooth/js/screens/save.js", "/photobooth/js/screens/select.js", "/photobooth/js/screens/shooting.js", "/photobooth/js/screens/start.js", "/photobooth/js/screens/thanks.js", "/photobooth/js/share.js", "/photobooth/js/timelapse/encoder.js", "/photobooth/js/timelapse/sampler.js", "/photobooth/manifest.webmanifest", "/photobooth/remote.css", "/photobooth/shared/css/base.css", "/photobooth/shared/css/hold-button.css", "/photobooth/shared/css/modal.css", "/photobooth/shared/css/toast.css", "/photobooth/shared/js/api.js", "/photobooth/shared/js/auto-return.js", "/photobooth/shared/js/beep.js", "/photobooth/shared/js/film/apply-film.js", "/photobooth/shared/js/film/color-lut.js", "/photobooth/shared/js/film/date-stamp.js", "/photobooth/shared/js/film/effects.js", "/photobooth/shared/js/film/film-data.js", "/photobooth/shared/js/flash.js", "/photobooth/shared/js/frame-categories.js", "/photobooth/shared/js/frame-composer.js", "/photobooth/shared/js/hold-button.js", "/photobooth/shared/js/idle-reset.js", "/photobooth/shared/js/load-script.js", "/photobooth/shared/js/media/camera.js", "/photobooth/shared/js/media/capture.js", "/photobooth/shared/js/media/orientation-hint.js", "/photobooth/shared/js/media/wake-lock.js", "/photobooth/shared/js/modal.js", "/photobooth/shared/js/print-status.js", "/photobooth/shared/js/screens.js", "/photobooth/shared/js/select-grid.js", "/photobooth/shared/js/timing.js", "/photobooth/shared/js/toast.js", "/photobooth/shooting.css", "/photobooth/vendor/jspdf.umd.min.js", "/photobooth/vendor/peerjs.min.js", "/photobooth/vendor/qrcode-generator.js"])));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request).then((response) => {
    if (response.ok && new URL(event.request.url).origin === location.origin) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy));
    }
    return response;
  })));
});
