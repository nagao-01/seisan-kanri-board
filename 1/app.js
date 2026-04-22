let fields = {};
let summary = {};

const numberFormat = new Intl.NumberFormat("ja-JP");

async function loadPartial(mountId, fallback = "") {
  const mount = document.querySelector(`#${mountId}`);
  if (!mount) return;

  try {
    const response = await fetch(mount.dataset.src);
    if (!response.ok) throw new Error(`Failed to load ${response.url}`);
    mount.outerHTML = await response.text();
  } catch (error) {
    if (fallback) {
      mount.outerHTML = fallback;
    }
    console.error(error);
  }
}

async function loadPartials() {
  await Promise.all([
    loadPartial("bodyLeftMount"),
    loadPartial("bodyRightMount", window.bodyRightFallback),
    loadPartial("footerMount"),
  ]);
}

function collectElements() {
  fields = {
    stockStatus: document.querySelector("#stockStatus"),
    priority: document.querySelector("#priority"),
  };

  summary = {
    orderNo: document.querySelector("#sumOrderNo"),
    item: document.querySelector("#sumItem"),
    qty: document.querySelector("#sumQty"),
    progress: document.querySelector("#sumProgress"),
    status: document.querySelector("#sumStatus"),
  };
}

function formatNumber(value) {
  const number = Number(value || 0);
  return numberFormat.format(number);
}

function parseMinutes(value) {
  const match = String(value || "").match(/\d+/);
  return match ? Number(match[0]) : 0;
}

function setupDiagonalCells() {
  document.querySelectorAll(".time-table tbody tr").forEach((row) => {
    const targets = [
      { cell: row.children[3], inputClass: "term-plan", cumClass: "cum-plan" },
      { cell: row.children[4], inputClass: "term-actual", cumClass: "cum-actual" },
      { cell: row.children[5], inputClass: "term-progress", cumClass: "cum-progress" },
      { cell: row.children[6], inputClass: "term-stop", cumClass: "cum-stop" },
      { cell: row.children[7], inputClass: "term-change", cumClass: "cum-change" },
    ];

    targets.forEach(({ cell, inputClass, cumClass }) => {
      const term = cell?.querySelector("input, .term-progress");
      if (!cell || !term) return;

      cell.classList.add("diagonal-cell");
      term.classList.add("diagonal-term-input", inputClass);

      if (inputClass === "term-stop" || inputClass === "term-change") {
        term.type = "number";
        term.min = "0";
        term.step = "1";
        term.value = String(parseMinutes(term.value));
        term.setAttribute("inputmode", "numeric");
      }

      if (!cell.querySelector(".diagonal-cumulative")) {
        const cumulative = document.createElement("span");
        cumulative.className = `diagonal-cumulative ${cumClass}`;
        cell.append(cumulative);
      }
    });
  });
}

function setupStopDetailCells() {
  document.querySelectorAll(".time-table tbody tr").forEach((row) => {
    [8, 9, 10, 11, 12].forEach((cellIndex) => {
      const cell = row.children[cellIndex];
      const firstInput = cell?.querySelector("input");
      if (!cell || !firstInput || cell.classList.contains("split-input-cell")) return;

      cell.classList.add("split-input-cell");
      cell.tabIndex = 0;

      const firstValue = cellIndex === 8 ? String(parseMinutes(firstInput.value)) : firstInput.value;
      cell.textContent = "";
      [firstValue, "", ""].forEach((value) => {
        const display = document.createElement("span");
        display.className = "split-display";
        display.textContent = value;
        cell.append(display);
      });
    });
  });
}

function setupStopDetailLayer() {
  const columns = [
    { label: "時間", type: "number" },
    { label: "現象", type: "text" },
    { label: "発生要因", type: "text" },
    { label: "処置", type: "text" },
    { label: "対策方法", type: "text" },
  ];
  const layer = document.createElement("div");
  layer.className = "stop-detail-layer hidden";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = `
    <form class="stop-detail-form">
      <div class="stop-detail-title"></div>
      <div class="stop-detail-grid">
        ${columns.map((column) => `<div class="stop-detail-head">${column.label}</div>`).join("")}
        ${Array.from({ length: 3 })
          .map(() =>
            columns
              .map(
                (column) =>
                  `<input class="stop-detail-input" type="${column.type}" ${
                    column.type === "number" ? 'min="0" step="1" inputmode="numeric"' : ""
                  } />`,
              )
              .join(""),
          )
          .join("")}
      </div>
      <div class="stop-detail-actions">
        <button type="submit">確定</button>
        <button type="button" class="stop-detail-cancel">取消</button>
      </div>
    </form>
  `;
  document.body.append(layer);

  const form = layer.querySelector(".stop-detail-form");
  const title = layer.querySelector(".stop-detail-title");
  const inputs = [...layer.querySelectorAll(".stop-detail-input")];
  const cancel = layer.querySelector(".stop-detail-cancel");
  let sourceRow = null;
  let dragState = null;

  function getDetailCells(row) {
    return [8, 9, 10, 11, 12].map((cellIndex) => row.children[cellIndex]);
  }

  function closeLayer() {
    sourceRow?.classList.remove("editing-row");
    layer.classList.add("hidden");
    layer.setAttribute("aria-hidden", "true");
    sourceRow = null;
  }

  function openLayer(row) {
    sourceRow?.classList.remove("editing-row");
    sourceRow = row;
    sourceRow.classList.add("editing-row");
    title.textContent = `${row.querySelector(".term-index")?.textContent?.trim() || ""}ターム 停止内容`;

    getDetailCells(row).forEach((cell, columnIndex) => {
      const values = [...cell.querySelectorAll(".split-display")].map((display) => display.textContent);
      for (let index = 0; index < 2; index += 1) {
        values.push("");
      }
      values.slice(0, 3).forEach((value, rowIndex) => {
        inputs[rowIndex * columns.length + columnIndex].value = value;
      });
    });

    layer.classList.remove("hidden");
    layer.setAttribute("aria-hidden", "false");
    form.style.left = "";
    form.style.top = "";
    form.style.transform = "";
    requestAnimationFrame(() => inputs[0].focus());
  }

  title.addEventListener("pointerdown", (event) => {
    const rect = form.getBoundingClientRect();
    dragState = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
    form.setPointerCapture(event.pointerId);
    form.classList.add("dragging");
    form.style.position = "fixed";
    form.style.left = `${rect.left}px`;
    form.style.top = `${rect.top}px`;
    form.style.transform = "none";
  });

  form.addEventListener("pointermove", (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    const maxLeft = window.innerWidth - form.offsetWidth;
    const maxTop = window.innerHeight - form.offsetHeight;
    const left = Math.min(Math.max(0, event.clientX - dragState.offsetX), Math.max(0, maxLeft));
    const top = Math.min(Math.max(0, event.clientY - dragState.offsetY), Math.max(0, maxTop));

    form.style.left = `${left}px`;
    form.style.top = `${top}px`;
  });

  form.addEventListener("pointerup", (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    form.releasePointerCapture(event.pointerId);
    form.classList.remove("dragging");
    dragState = null;
  });

  form.addEventListener("pointercancel", () => {
    form.classList.remove("dragging");
    dragState = null;
  });

  function commitValues() {
    if (!sourceRow) return;

    getDetailCells(sourceRow).forEach((cell, columnIndex) => {
      const displays = [...cell.querySelectorAll(".split-display")];
      displays.forEach((display, rowIndex) => {
        display.textContent = inputs[rowIndex * columns.length + columnIndex].value;
      });
    });
    closeLayer();
  }

  document.querySelectorAll(".time-table tbody tr").forEach((row) => {
    getDetailCells(row).forEach((cell) => {
      cell.addEventListener("click", () => openLayer(row));
      cell.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openLayer(row);
        }
      });
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    commitValues();
  });

  cancel.addEventListener("click", closeLayer);

  layer.addEventListener("pointerdown", (event) => {
    if (event.target === layer) closeLayer();
  });

  document.addEventListener("keydown", (event) => {
    if (layer.classList.contains("hidden")) return;
    if (event.key === "Escape") closeLayer();
  });
}

function setupNumberInputLayer() {
  const layer = document.createElement("div");
  layer.className = "number-input-layer hidden";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = `
    <form class="number-input-form">
      <div class="number-input-target"></div>
      <input class="number-input-field" type="number" />
      <button type="submit">確定</button>
      <button type="button" class="number-input-cancel">取消</button>
    </form>
  `;
  document.body.append(layer);

  const form = layer.querySelector(".number-input-form");
  const field = layer.querySelector(".number-input-field");
  const target = layer.querySelector(".number-input-target");
  const cancel = layer.querySelector(".number-input-cancel");
  let source = null;

  function getInputLabel(input) {
    const cell = input.closest("td");
    const row = input.closest("tr");
    const table = input.closest("table");
    if (!cell || !row || !table) return "編集中";

    const term = row.querySelector(".term-index")?.textContent?.trim() || "";
    const columnIndex = [...row.children].indexOf(cell);
    const headerRows = table.tHead?.rows || [];
    const topHeader = headerRows[0]?.cells[columnIndex]?.textContent?.trim() || "";
    const subHeader =
      columnIndex >= 8 && columnIndex <= 13
        ? headerRows[1]?.cells[columnIndex - 8]?.textContent?.trim() || ""
        : "";
    const header = subHeader || topHeader || "入力";

    return term ? `${term}ターム / ${header}` : header;
  }

  function closeLayer() {
    source?.closest("td")?.classList.remove("editing-cell");
    layer.classList.add("hidden");
    layer.setAttribute("aria-hidden", "true");
    source = null;
  }

  function commitValue() {
    if (!source) return;

    source.value = field.value;
    source.dispatchEvent(new Event("input", { bubbles: true }));
    source.dispatchEvent(new Event("change", { bubbles: true }));
    closeLayer();
  }

  function openLayer(input) {
    source?.closest("td")?.classList.remove("editing-cell");
    source = input;
    source.closest("td")?.classList.add("editing-cell");
    target.textContent = getInputLabel(input);
    field.value = input.value;
    field.min = input.min;
    field.max = input.max;
    field.step = input.step || "1";
    layer.classList.remove("hidden");
    layer.setAttribute("aria-hidden", "false");
    input.blur();

    requestAnimationFrame(() => {
      field.focus();
      field.select();
    });
  }

  document.addEventListener("focusin", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!input.matches(".time-table input[type='number']")) return;
    if (layer.contains(input)) return;

    openLayer(input);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    commitValue();
  });

  cancel.addEventListener("click", closeLayer);

  layer.addEventListener("pointerdown", (event) => {
    if (event.target === layer) closeLayer();
  });

  document.addEventListener("keydown", (event) => {
    if (layer.classList.contains("hidden")) return;
    if (event.key === "Escape") closeLayer();
  });
}

function getTermTotals() {
  const plans = [...document.querySelectorAll(".term-plan")];
  const actuals = [...document.querySelectorAll(".term-actual")];

  return plans.reduce(
    (totals, plan, index) => {
      totals.plan += Number(plan.value || 0);
      totals.actual += Number(actuals[index]?.value || 0);
      return totals;
    },
    { plan: 0, actual: 0 },
  );
}

function updateTermProgress(row) {
  const plan = Number(row.querySelector(".term-plan")?.value || 0);
  const actual = Number(row.querySelector(".term-actual")?.value || 0);
  const progress = row.querySelector(".term-progress");

  if (!progress) return;

  progress.textContent = formatNumber(actual - plan);
}

function updateCumulativeValues() {
  let cumulativePlan = 0;
  let cumulativeActual = 0;
  let cumulativeStop = 0;
  let cumulativeChange = 0;

  document.querySelectorAll(".time-table tbody tr").forEach((row) => {
    updateTermProgress(row);

    const plan = Number(row.querySelector(".term-plan")?.value || 0);
    const actual = Number(row.querySelector(".term-actual")?.value || 0);
    const stop = parseMinutes(row.querySelector(".term-stop")?.value);
    const change = parseMinutes(row.querySelector(".term-change")?.value);

    cumulativePlan += plan;
    cumulativeActual += actual;
    cumulativeStop += stop;
    cumulativeChange += change;

    row.querySelector(".cum-plan").textContent = formatNumber(cumulativePlan);
    row.querySelector(".cum-actual").textContent = formatNumber(cumulativeActual);
    row.querySelector(".cum-progress").textContent = formatNumber(cumulativeActual - cumulativePlan);
    row.querySelector(".cum-stop").textContent = `${cumulativeStop}分`;
    row.querySelector(".cum-change").textContent = `${cumulativeChange}分`;
  });
}

function updateSummary() {
  const totals = getTermTotals();
  const progress = totals.actual - totals.plan;

  summary.qty.textContent = `${formatNumber(totals.plan)} / ${formatNumber(totals.actual)}`;
  summary.progress.textContent = formatNumber(progress);
  summary.status.textContent = fields.priority.checked
    ? `${fields.stockStatus.value}・優先`
    : fields.stockStatus.value;
}

async function init() {
  await loadPartials();
  collectElements();

  Object.values(fields).filter(Boolean).forEach((field) => {
    field.addEventListener("input", updateSummary);
    field.addEventListener("change", updateSummary);
  });

  setupDiagonalCells();
  setupStopDetailCells();
  setupStopDetailLayer();
  setupNumberInputLayer();

  document.querySelectorAll(".time-table tbody tr").forEach((row) => {
    row.querySelectorAll(".term-plan, .term-actual, .term-stop, .term-change").forEach((field) => {
      field.addEventListener("input", () => {
        updateTermProgress(row);
        updateCumulativeValues();
        updateSummary();
      });
    });
  });

  updateCumulativeValues();
  updateSummary();
}

init();
