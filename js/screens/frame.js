// Màn chọn frame trên điện thoại: ghép ngay bằng canvas, không gửi ảnh lên máy chủ.
// Ảnh xem trước ở trên; frame (theo nhóm), màu phim, ngày tháng ở dưới. Đổi gì là ghép lại ngay.
// Bấm Tiếp tục: nếu có màu phim/ngày tháng thì áp luôn cho 9 ảnh lẻ.
// Bật "Câu chúc" trong Tính năng thêm: mỗi bản dải có một câu chúc, giữ nguyên trong cả lượt.
// Bật "Thay nền": thêm hàng Nền; chọn nền là thay cho cả ảnh ghép lẫn 9 ảnh lẻ.
// Bật "Sticker theo khuôn mặt": thêm hàng Sticker, vẽ lên ảnh đã chụp (sau khi thay nền), không chạy lúc chụp.
// Trả về "back" hoặc { sheetBlob, shots (Blob[] đã áp màu, hoặc null nếu giữ nguyên), film }.

import { applyFilm, loadFilm } from "/photobooth/shared/js/film/apply-film.js";
import { framePreviewUrl, groupFrames } from "/photobooth/shared/js/frame-categories.js";
import { canvasToJpeg, composeSheet, loadImage } from "/photobooth/shared/js/frame-composer.js";
import { showScreen, waitForClick } from "/photobooth/shared/js/screens.js";
import { loadFortuneFont } from "/photobooth/shared/js/extras/fortune-ribbon.js";
import { pickFortunes } from "/photobooth/shared/js/extras/occasions.js";
import { localExtrasStore } from "/photobooth/shared/js/extras/store.js";
import { showToast } from "/photobooth/shared/js/toast.js";
import { backgroundChoices, preloadSegmenter, replaceBackground } from "/photobooth/shared/js/vision/background.js";
import { applyStickers, preloadFaces } from "/photobooth/shared/js/vision/face-stickers.js";
import { createStickerPicker } from "/photobooth/shared/js/vision/sticker-picker.js";
import { createPhotoChooser } from "/photobooth/shared/js/photo-chooser.js";

// Ô ảnh trên tờ in chỉ ~520 px: thu nhỏ trước khi áp màu cho nhanh trên điện thoại
const SLOT_WORK_SIZE = 1200;
const MAX_COPIES = 4;
const NO_BACKGROUND = "none";
const FRESH = { film: "none", dateStamp: false, fortunes: null, background: NO_BACKGROUND, stickers: [] };
const remembered = { key: null, ...FRESH };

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
    bgRow: document.getElementById("guest-bg-row"),
    bgs: document.getElementById("guest-bg-options"),
    stickerRow: document.getElementById("guest-sticker-row"),
    stickers: document.getElementById("guest-sticker-options"),
  };
  if (remembered.key !== sessionKey) {
    Object.assign(remembered, { key: sessionKey, ...FRESH, stickers: [] });
  }
  const extras = await localExtrasStore.load();
  if (extras.fortune) {
    remembered.fortunes ??= pickFortunes(extras.occasion, MAX_COPIES); // quay lại chọn ảnh vẫn giữ câu cũ
    await loadFortuneFont();
  }
  const fortunes = extras.fortune ? remembered.fortunes : [];
  const photos = await Promise.all(picks.map((index) => loadImage(shotUrls[index - 1])));
  // Frame ít ô hơn số ảnh đã chọn (khổ ngang 1 ảnh lớn…): khách chọn ảnh nào vào khung
  const chooser = createPhotoChooser(document.getElementById("guest-frame-photos"), picks.map((i) => shotUrls[i - 1]), () => render());
  const groups = groupFrames(frames);
  const decors = new Map();
  const state = { frame: null, sheetBlob: null, request: 0 };

  async function render() {
    if (!state.frame) return;
    const request = ++state.request; // bấm liên tục: chỉ nhận kết quả lần cuối
    ui.next.disabled = true;
    ui.stage.classList.add("loading");
    try {
      const used = chooser.pick(photos);
      const seeds = chooser.pick(picks);
      const [decor, film, sources] = await Promise.all([decorOf(state.frame), filmOf(remembered.film), withEffects(used)]);
      if (request !== state.request) return;
      const stamp = remembered.dateStamp ? new Date() : null;
      const filtered = sources.map((photo, i) => (film || stamp
        ? applyFilm(photo, film, { seed: seeds[i], stamp, maxSize: SLOT_WORK_SIZE })
        : photo));
      const blob = await canvasToJpeg(composeSheet(state.frame, filtered, decor, { fortunes }));
      if (request !== state.request) return;
      if (ui.preview.src) URL.revokeObjectURL(ui.preview.src);
      ui.preview.src = URL.createObjectURL(blob);
      state.sheetBlob = blob;
      ui.next.disabled = false;
    } finally {
      if (request === state.request) ui.stage.classList.remove("loading");
    }
  }

  /** Ảnh đã thay nền rồi vẽ sticker (nếu có chọn); lỗi phần nào thì báo và bỏ phần đó. */
  async function withEffects(images) {
    let result = images;
    if (remembered.background !== NO_BACKGROUND) {
      try {
        result = await Promise.all(images.map((image) => replaceBackground(image, remembered.background)));
      } catch (error) {
        showToast(error.message, 5000);
        remembered.background = NO_BACKGROUND;
        markActive(ui.bgs, (el) => el.dataset.key === NO_BACKGROUND);
      }
    }
    if (remembered.stickers.length) {
      try {
        result = await Promise.all(images.map((image, i) => applyStickers(image, remembered.stickers, result[i])));
      } catch (error) {
        showToast(`Không vẽ được sticker (${error.message})`, 5000);
        remembered.stickers = [];
        createStickerPicker(ui.stickers, [], onStickers);
      }
    }
    return result;
  }

  function onStickers(keys) {
    remembered.stickers = keys;
    render();
  }

  function decorOf(spec) {
    if (!spec.decor) return null;
    if (!decors.has(spec.name)) decors.set(spec.name, loadImage(`/photobooth/frames/${spec.decor}`));
    return decors.get(spec.name);
  }

  function chooseFrame(spec) {
    state.frame = spec;
    chooser.setNeeded(spec.slots.length);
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
  ui.bgRow.hidden = !extras.background;
  if (extras.background) {
    preloadSegmenter().catch(() => {}); // tải sẵn mô hình trong lúc khách xem frame
    await wireBackgrounds(ui, render);
  }
  ui.stickerRow.hidden = !extras.face_stickers;
  if (extras.face_stickers) {
    preloadFaces().catch(() => {});
    createStickerPicker(ui.stickers, remembered.stickers, onStickers);
  }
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
      const shots = await finishShots(shotUrls, ui.next);
      return { sheetBlob: state.sheetBlob, shots, film: remembered.film };
    }
  } finally {
    stopFilm();
  }
}

/** Áp nền/màu phim/ngày tháng cho cả 9 ảnh lẻ (bản đầy đủ), hiện tiến độ trên nút. */
async function finishShots(shotUrls, button) {
  const background = remembered.background !== NO_BACKGROUND;
  const stickers = remembered.stickers;
  if (remembered.film === "none" && !remembered.dateStamp && !background && !stickers.length) return null;
  const film = await filmOf(remembered.film);
  const stamp = remembered.dateStamp ? new Date() : null;
  const label = button.textContent;
  button.disabled = true;
  try {
    const blobs = [];
    for (const [i, url] of shotUrls.entries()) {
      button.textContent = `Đang hoàn thiện ảnh ${i + 1}/${shotUrls.length}…`;
      await new Promise((resolve) => setTimeout(resolve, 0)); // cho màn hình kịp vẽ lại chữ trên nút
      const original = await loadImage(url);
      let image = original;
      if (background) image = await replaceBackground(original, remembered.background).catch(() => original);
      if (stickers.length) image = await applyStickers(original, stickers, image).catch(() => image);
      blobs.push(await canvasToJpeg(film || stamp ? applyFilm(image, film, { seed: i + 1, stamp }) : image));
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

async function wireBackgrounds(ui, onChange) {
  let choices = [];
  try { choices = await backgroundChoices(); } catch { /* không tải được danh sách nền: chỉ còn Gốc */ }
  const items = [{ key: NO_BACKGROUND, label: "Gốc", thumb: null }, ...choices];
  ui.bgs.replaceChildren(...items.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.key = item.key;
    if (item.thumb) {
      const thumb = document.createElement("img");
      thumb.src = item.thumb;
      thumb.alt = "";
      button.appendChild(thumb);
    }
    button.append(item.label);
    button.addEventListener("click", () => {
      remembered.background = item.key;
      markActive(ui.bgs, (el) => el.dataset.key === item.key);
      onChange();
    });
    return button;
  }));
  markActive(ui.bgs, (el) => el.dataset.key === remembered.background);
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
  button.classList.toggle("wide", isLandscape(spec));
  const image = document.createElement("img");
  image.src = framePreviewUrl(spec);
  image.alt = spec.title || spec.name;
  image.loading = "lazy";
  button.appendChild(image);
  button.addEventListener("click", () => onChoose(spec));
  return button;
}

function isLandscape(spec) {
  return spec.sheet?.[0] > spec.sheet?.[1];
}

function markActive(container, isActive) {
  container.querySelectorAll("button").forEach((el) => el.classList.toggle("active", isActive(el)));
}
