// Frame cần ít ảnh hơn số ảnh khách đã chọn (vd khổ ngang 1 ảnh lớn): hàng ảnh nhỏ để chọn ảnh nào vào khung.
// Mặc định lấy các ảnh đầu tiên. Khung cần n ảnh: chạm ảnh nào là ảnh đó vào khung, quá n thì bỏ ảnh chạm sớm nhất.

export function createPhotoChooser(root, thumbUrls, onChange) {
  const list = root.querySelector(".pc-list");
  const label = root.querySelector(".pc-label");
  let needed = thumbUrls.length;
  let chosen = thumbUrls.map((_, i) => i); // vị trí trong danh sách ảnh đã chọn, theo thứ tự vào khung

  const buttons = thumbUrls.map((url, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<img alt=""><span class="pc-badge"></span>`;
    button.querySelector("img").src = url;
    button.addEventListener("click", () => {
      if (chosen.includes(i)) return; // đã trong khung
      chosen = [...chosen, i].slice(-needed); // vào khung, bỏ ảnh chọn sớm nhất nếu thừa
      render();
      onChange();
    });
    return button;
  });
  list.replaceChildren(...buttons);

  function render() {
    buttons.forEach((button, i) => {
      const order = chosen.indexOf(i);
      button.classList.toggle("active", order >= 0);
      button.querySelector(".pc-badge").textContent = order >= 0 && needed > 1 ? String(order + 1) : "";
    });
  }

  return {
    /** Frame mới cần bao nhiêu ảnh; đủ ảnh thì ẩn hàng chọn. */
    setNeeded(count) {
      needed = Math.min(count, thumbUrls.length);
      root.hidden = needed >= thumbUrls.length;
      chosen = chosen.slice(0, needed);
      for (let i = 0; chosen.length < needed; i += 1) if (!chosen.includes(i)) chosen.push(i);
      label.textContent = needed === 1 ? "Chọn ảnh cho khung này" : `Chọn ${needed} ảnh cho khung này`;
      render();
    },
    /** Lấy phần tử tương ứng các ảnh đã chọn (theo thứ tự vào khung). */
    pick(items) {
      return chosen.slice(0, needed).map((i) => items[i]);
    },
  };
}
