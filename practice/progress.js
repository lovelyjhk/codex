(() => {
  const prefix = "doitcodex.practice.completed.";
  const summary = document.querySelector("#practice-progress");
  const exercises = new Map();
  let storage;
  try { storage = window.localStorage; } catch { /* Use the current page if storage is blocked. */ }

  function readCompleted(key) {
    try { return storage?.getItem(key) === "1"; } catch { return false; }
  }

  function updateSummary(saves = Boolean(storage)) {
    const completed = [...exercises.values()].filter(input => input.checked).length;
    summary.textContent = `완료 ${completed} / ${exercises.size}${saves ? "" : " · 현재 페이지"}`;
  }

  const rows = document.querySelectorAll("#main details.recipe > ul > li, #chapter16 > ol.workroom-exercises > li");
  for (const row of rows) {
    const id = row.querySelector(":scope > code")?.textContent.trim();
    const title = row.querySelector(":scope > span")?.textContent.trim();
    if (!title || !/^\d{2}-[a-z0-9-]+$/.test(id ?? "")) continue;

    const key = prefix + id;
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("aria-label", `${title} (${id}) 완료`);
    input.checked = readCompleted(key);
    label.className = "practice-completion";
    label.append(input, "완료");
    row.classList.add("practice-completion-row");
    row.append(label);
    exercises.set(key, input);

    input.addEventListener("change", () => {
      let saved = Boolean(storage);
      try {
        if (input.checked) storage?.setItem(key, "1");
        else storage?.removeItem(key);
      } catch { saved = false; }
      updateSummary(saved);
    });
  }

  if (!exercises.size) return;
  summary.hidden = false;
  updateSummary();
  window.addEventListener("storage", ({ storageArea, key, newValue }) => {
    if (storageArea !== storage) return;
    if (key === null) {
      for (const input of exercises.values()) input.checked = false;
    } else if (exercises.has(key)) {
      exercises.get(key).checked = newValue === "1";
    } else {
      return;
    }
    updateSummary();
  });
})();
