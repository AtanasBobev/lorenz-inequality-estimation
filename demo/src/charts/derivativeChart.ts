import { AppState } from "../types.js";

export function renderDerivativeChart(canvas: HTMLCanvasElement | null, state: AppState): void {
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
  const toX = (p: number) => pad.left + p * plotW;
  const toY = (val: number) => pad.top + (1 - Math.max(0, Math.min(val, maxY)) / maxY) * plotH;

  // Grid lines
  ctx.strokeStyle = "#e5e5e5";
  ctx.lineWidth = 1;
  ctx.font = "12px 'Times New Roman', Times, Georgia, serif";
  ctx.fillStyle = "#595959";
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

  const yTicks = [0, 1.0, 2.0, 3.0];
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

  // Axis labels
  ctx.font = "13px 'Times New Roman', Times, Georgia, serif";
  ctx.fillStyle = "#000000";
  ctx.fillText("Population share (p)", pad.left + plotW / 2, h - 8);

  ctx.save();
  ctx.translate(15, pad.top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("y(p) / μ", 0, 0);
  ctx.restore();

  // Marginal income derivative curve
  if (state.currentModel && state.validation.isValid) {
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const steps = 180;
    for (let i = 1; i <= steps; i++) {
      const p = Math.min(0.99, i / steps);
      const deriv = state.currentModel.derivative(p);
      if (!Number.isFinite(deriv)) continue;
      const x = toX(p);
      const y = toY(deriv);
      if (i === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Normalized Poverty Threshold horizontal line
  if (!state.currentModel || !state.paramValidation.isValid || !state.validation.isValid) return;
  const meanInc = state.dataset.meanIncome;
  const normThreshold = state.povertyLine / meanInc;
  const yZ = toY(normThreshold);

  ctx.strokeStyle = "#6c757d";
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pad.left, yZ);
  ctx.lineTo(pad.left + plotW, yZ);
  ctx.stroke();
  ctx.setLineDash([]);

  // Poverty headcount intersection point
  if (state.currentHeadcount > 0 && state.currentHeadcount < 1 && state.validation.isValid) {
    const xH = toX(state.currentHeadcount);

    // Drop line
    ctx.strokeStyle = "#adb5bd";
    ctx.setLineDash([2, 2]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xH, yZ);
    ctx.lineTo(xH, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Intersection marker
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.rect(xH - 4, yZ - 4, 8, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.fillRect(xH - 2, yZ - 2, 4, 4);

    // Coordinate tag with clean halo placed clear of the curve
    ctx.font = "bold 12px 'Times New Roman', Times, Georgia, serif";
    const tagText = `H = ${(state.currentHeadcount * 100).toFixed(1)}%`;
    const tagW = ctx.measureText(tagText).width;
    const placeLeft = xH + 10 + tagW > pad.left + plotW;
    const tagX = placeLeft ? xH - tagW - 8 : xH + 8;
    const tagY = Math.max(pad.top + 14, yZ - 14);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillRect(tagX - 3, tagY - 12, tagW + 6, 16);
    ctx.fillStyle = "#000000";
    ctx.textAlign = "left";
    ctx.fillText(tagText, tagX, tagY);
  }

  // Pointer hover crosshair
  if (state.hoverP !== undefined && state.hoverP !== null) {
    const p = Math.max(0.005, Math.min(0.99, state.hoverP));
    const d = state.currentModel.derivative(p);
    const hx = toX(p);
    const hy = toY(d);
    ctx.save();
    ctx.strokeStyle = "rgba(28, 28, 28, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, pad.top);
    ctx.lineTo(hx, pad.top + plotH);
    ctx.stroke();
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
