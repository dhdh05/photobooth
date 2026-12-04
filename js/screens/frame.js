// Màn chọn frame trên điện thoại: ghép ngay bằng canvas, không gửi ảnh lên máy chủ.
// Ảnh xem trước ở trên; frame (theo nhóm), màu phim, ngày tháng ở dưới. Đổi gì là ghép lại ngay.
// Bấm Tiếp tục: nếu có màu phim/ngày tháng thì áp luôn cho 9 ảnh lẻ.
// Trả về "back" hoặc { sheetBlob, shots (Blob[] đã áp màu, hoặc null nếu giữ nguyên), film }.

import { applyFilm, loadFilm } from "/photobooth/shared/js/film/apply-film.js";
import { framePreviewUrl, groupFrames } from "/photobooth/shared/js/frame-categories.js";
import { canvasToJpeg, composeSheet, loadImage } from "/photobooth/shared/js/frame-composer.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";

// Ô ảnh trên tờ in chỉ ~520 px: thu nhỏ trước khi áp màu cho nhanh trên điện thoại
const SLOT_WORK_SIZE = 1200;
const remembered = { key: null, film: "none", dateStamp: false };

export async function runFrame(shotUrls, picks, frames, filmPresets = [], sessionKey = null) {
  const ui = {
    stage: document.getElementById("guest-frame-stage"),
    preview: document.getElementById("guest-frame-preview"),
    tabs: document.getElementById("guest-frame-tabs"),
    list: document.getElementById("guest-frame-list"),
    films: document.getElementById("guest-film-options"),
    date: document.getElementById("guest-film-date"),
    next: document.getElementById("guest-frame-next"),
    back: document.getElementById("guest-frame-back"),
  };
  if (remembered.key !== sessionKey) Object.assign(remembered, { key: sessionKey, film: "none", dateStamp: false });
  const photos = await Promise.all(picks.map((index) => loadImage(shotUrls[index - 1])));
  const groups = groupFrames(frames);
  const decors = new Map();
  const state = { frame: null, sheetBlob: null, request: 0 };

  async function render() {
    if (!state.frame) return;
    const request = ++state.request; // bấm liên tục: chỉ nhận kết quả lần cuối
    ui.next.disabled = true;
    ui.stage.classList.add("loading");
    try {
      const [decor, film] = await Promise.all([decorOf(state.frame), filmOf(remembered.film)]);
      const stamp = remembered.dateStamp ? new Date() : null;
      const filtered = photos.map((photo, i) => (film || stamp
        ? applyFilm(photo, film, { seed: picks[i], stamp, maxSize: SLOT_WORK_SIZE })
        : photo));
      const blob = await canvasToJpeg(composeSheet(state.frame, filtered, decor));
      if (request !== state.request) return;
      if (ui.preview.src) URL.revokeObjectURL(ui.preview.src);
      ui.preview.src = URL.createObjectURL(blob);
      state.sheetBlob = blob;
      ui.next.disabled = false;
    } finally {
      if (request === state.request) ui.stage.classList.remove("loading");
    }
  }

  function decorOf(spec) {
    if (!spec.decor) return null;
    if (!decors.has(spec.name)) decors.set(spec.name, loadImage(`/photobooth/frames/${spec.decor}`));
    return decors.get(spec.name);
  }

  function chooseFrame(spec) {
    state.frame = spec;
    markActive(ui.list, (el) => el.dataset.name === spec.name);
    render();
  }

  function openGroup(group) {
    markActive(ui.tabs, (el) => el.dataset.key === group.key);
    ui.list.replaceChildren(...group.frames.map((spec) => frameButton(spec, chooseFrame)));
    markActive(ui.list, (el) => el.dataset.name === state.frame?.name);
  }

  ui.tabs.replaceChildren(...groups.map((group) => tabButton(group, openGroup)));
  ui.tabs.hidden = groups.length < 2;
  const stopFilm = wireFilm(ui, filmPresets, render);
  ui.preview.removeAttribute("src");
  showScreen("frame");
  if (groups.length) {
    openGroup(groups[0]);
    chooseFrame(groups[0].frames[0]);
  }

  try {
    for (;;) {
      const clicked = await waitForClick(ui.next, ui.back);
      if (clicked === ui.back) return "back";
      const shots = await filmShots(shotUrls, ui.next);
      return { sheetBlob: state.sheetBlob, shots, film: remembered.film };
    }
  } finally {
    stopFilm();
  }
}

/** Áp màu phim/ngày tháng cho cả 9 ảnh lẻ (bản đầy đủ), hiện tiến độ trên nút. */
async function filmShots(shotUrls, button) {
  if (remembered.film === "none" && !remembered.dateStamp) return null;
  const film = await filmOf(remembered.film);
  const stamp = remembered.dateStamp ? new Date() : null;
  const label = button.textContent;
  button.disabled = true;
  try {
    const blobs = [];
    for (const [i, url] of shotUrls.entries()) {
      button.textContent = `Đang thêm màu ${i + 1}/${shotUrls.length}…`;
      await new Promise((resolve) => setTimeout(resolve, 0)); // cho màn hình kịp vẽ lại chữ trên nút
      blobs.push(await canvasToJpeg(applyFilm(await loadImage(url), film, { seed: i + 1, stamp })));
    }
    return blobs;
  } finally {
    button.textContent = label;
    button.disabled = false;
  }
}

function filmOf(key) {
  return key === "none" ? Promise.resolve(null) : loadFilm(key);
}

function wireFilm(ui, presets, onChange) {
  ui.films.parentElement.hidden = presets.length === 0;
  ui.films.replaceChildren(...presets.map((preset) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.key = preset.key;
    button.textContent = preset.label;
    button.addEventListener("click", () => {
      remembered.film = preset.key;
      markActive(ui.films, (el) => el.dataset.key === preset.key);
      onChange();
    });
    return button;
  }));
  markActive(ui.films, (el) => el.dataset.key === remembered.film);
  ui.date.checked = remembered.dateStamp;
  const onDate = () => {
    remembered.dateStamp = ui.date.checked;
    onChange();
  };
  ui.date.addEventListener("change", onDate);
  return () => ui.date.removeEventListener("change", onDate);
}

function tabButton(group, onOpen) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.key = group.key;
  button.textContent = group.label;
  button.addEventListener("click", () => onOpen(group));
  return button;
}

function frameButton(spec, onChoose) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.name = spec.name;
  button.title = spec.title || spec.name;
  const image = document.createElement("img");
  image.src = framePreviewUrl(spec);
  image.alt = spec.title || spec.name;
  image.loading = "lazy";
  button.appendChild(image);
  button.addEventListener("click", () => onChoose(spec));
  return button;
}

function markActive(container, isActive) {
  container.querySelectorAll("button").forEach((el) => el.classList.toggle("active", isActive(el)));
}
