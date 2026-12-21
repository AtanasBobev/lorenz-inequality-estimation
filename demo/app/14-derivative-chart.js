"use strict";
// demo/src/charts/derivativeChart.ts
function renderDerivativeChart(canvas, state2) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rect = canvas.getBoundingClientRect();
  const w = rect.width > 50 ? rect.width : 580;
  const h = rect.height > 50 ? rect.height : 220;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  const pad = { left: 52, right: 28, top: 20, bottom: 38 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxY = 3.5;
  const toX = (p) => pad.left + p * plotW;
  const toY = (val) => pad.top + (1 - Math.min(val, maxY) / maxY) * plotH;
  ctx.strokeStyle = "#e9ecef";
  ctx.lineWidth = 1;
  ctx.font = "11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillStyle = "#6c757d";
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    const val = i / 5;
    const x = toX(val);
    ctx.beginPath();
    ctx.moveTo(x, pad.top);
    ctx.lineTo(x, pad.top + plotH);
    ctx.stroke();
    ctx.fillText(val.toFixed(1), x, pad.top + plotH + 16);
  }
  const yTicks = [0, 1, 2, 3];
  for (const yt of yTicks) {
    const y = toY(yt);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + plotW, y);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(yt.toFixed(1), pad.left - 8, y + 4);
    ctx.textAlign = "center";
  }
  ctx.font = "12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillStyle = "#212529";
  ctx.fillText("Population share (p)", pad.left + plotW / 2, h - 8);
  ctx.save();
  ctx.translate(15, pad.top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("y(p) / \u03BC", 0, 0);
  ctx.restore();
  if (state2.currentModel && state2.validation.isValid) {
    ctx.strokeStyle = "#246b60";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const steps = 180;
    for (let i = 1; i <= steps; i++) {
      const p = Math.min(0.99, i / steps);
      const deriv = state2.currentModel.derivative(p);
      const x = toX(p);
      const y = toY(deriv);
      if (i === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (!state2.currentModel || !state2.paramValidation.isValid || !state2.validation.isValid) return;
  const meanInc = state2.dataset.meanIncome;
  const normThreshold = state2.povertyLine / meanInc;
  const yZ = toY(normThreshold);
  ctx.strokeStyle = "#6c757d";
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pad.left, yZ);
  ctx.lineTo(pad.left + plotW, yZ);
  ctx.stroke();
  ctx.setLineDash([]);
  if (state2.currentHeadcount > 0 && state2.currentHeadcount < 1 && state2.validation.isValid) {
    const xH = toX(state2.currentHeadcount);
    ctx.strokeStyle = "#adb5bd";
    ctx.setLineDash([2, 2]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xH, yZ);
    ctx.lineTo(xH, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(xH - 4, yZ - 4, 8, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#111827";
    ctx.fillRect(xH - 2, yZ - 2, 4, 4);
    ctx.font = "bold 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace";
    ctx.fillStyle = "#212529";
    ctx.textAlign = "left";
    const tagText = `H = ${(state2.currentHeadcount * 100).toFixed(1)}%`;
    ctx.fillText(tagText, xH + 8, Math.max(pad.top + 14, yZ - 6));
  }
}

// demo/src/tableEditor.ts
function renderTable(tableBody, points, validation, onUpdate, onDelete) {
  if (!tableBody) return;
  tableBody.innerHTML = "";
  const errorsByRow = /* @__PURE__ */ new Map();
  for (const err of validation.errors) {
    if (!errorsByRow.has(err.rowIndex)) {
      errorsByRow.set(err.rowIndex, /* @__PURE__ */ new Set());
    }
    errorsByRow.get(err.rowIndex).add(err.field);
  }
  points.forEach((pt, index) => {
    const isFirst = index === 0;
    const isLast = index === points.length - 1;
    const rowErrors = errorsByRow.get(index);
    const hasPError = rowErrors ? rowErrors.has("p") || rowErrors.has("all") : false;
    const hasLError = rowErrors ? rowErrors.has("L") || rowErrors.has("all") : false;
    const tr = document.createElement("tr");
    if (rowErrors && rowErrors.size > 0) {
      tr.className = "table-row-invalid";
    }
    const pClass = `form-control form-control-sm font-monospace ${hasPError ? "is-invalid" : ""}`;
    const lClass = `form-control form-control-sm font-monospace ${hasLError ? "is-invalid" : ""}`;
    const lockBadge = isFirst ? `<span class="badge badge-secondary" title="Anchor (0, 0)">0.000</span>` : isLast ? `<span class="badge badge-secondary" title="Anchor (1, 1)">1.000</span>` : "";
    tr.innerHTML = `
    <td class="text-muted text-center py-1" style="width: 32px; font-size: 0.75rem;">${index + 1}</td>
    <td class="py-1">
      ${isFirst || isLast ? lockBadge : `<input aria-label="Population share, observation ${index + 1}" type="number" step="0.001" min="0" max="1" class="${pClass}" value="${pt.populationShare}" data-idx="${index}" data-field="p">`}
    </td>
    <td class="py-1">
      ${isFirst || isLast ? lockBadge : `<input aria-label="Income share, observation ${index + 1}" type="number" step="0.001" min="0" max="1" class="${lClass}" value="${pt.incomeShare}" data-idx="${index}" data-field="L">`}
    </td>
    <td class="text-center py-1" style="width: 46px;">
      ${isFirst || isLast ? `<span class="badge badge-secondary badge-na" title="Anchor boundary fixed">N/A</span>` : `<button aria-label="Remove observation ${index + 1}" class="btn btn-sm btn-outline-secondary py-0 px-1" data-delete="${index}" title="Remove knot" style="line-height: 1.2;">&times;</button>`}
    </td>
  `;
    tableBody.appendChild(tr);
  });
  tableBody.oninput = (e) => {
    const target = e.target;
    const idx = parseInt(target.getAttribute("data-idx") || "-1", 10);
    const field = target.getAttribute("data-field");
    const val = parseFloat(target.value);
    if (idx >= 0) {
      onUpdate(idx, field, val);
    }
  };
  tableBody.onclick = (e) => {
    const target = e.target;
    const delIdx = target.getAttribute("data-delete");
    if (delIdx !== null) {
      const idx = parseInt(delIdx, 10);
      onDelete(idx);
    }
  };
}
