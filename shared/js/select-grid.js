// Lưới chọn ảnh dùng chung cho iPad và điện thoại khách.
// Thứ tự chạm chính là thứ tự ảnh vào các ô của frame.

export function createSelectGrid(container, imageUrls, maxPicks, onChange) {
  let picks = [];
  container.innerHTML = "";
  container.classList.add("select-grid");

  const buttons = imageUrls.map((url, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<img src="${url}" alt="Ảnh ${i + 1}"><span class="badge" hidden></span>`;
    button.addEventListener("click", () => toggle(i + 1));
    container.appendChild(button);
    return button;
  });

  function toggle(index) {
    if (picks.includes(index)) {
      picks = picks.filter((value) => value !== index);
    } else if (picks.length < maxPicks) {
      picks = [...picks, index];
    }
    render();
    onChange([...picks]);
  }

  function render() {
    buttons.forEach((button, i) => {
      const order = picks.indexOf(i + 1);
      const badge = button.querySelector(".badge");
      button.classList.toggle("picked", order >= 0);
      badge.hidden = order < 0;
      badge.textContent = order >= 0 ? String(order + 1) : "";
    });
  }

  return { getPicks: () => [...picks] };
}
