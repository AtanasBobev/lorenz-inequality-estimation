"use strict";
// demo/src/metricsRenderer.ts
function appendAlertLine(container, label, message) {
  const row = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = label;
  row.appendChild(strong);
  row.appendChild(document.createTextNode(` ${message}`));
  container.appendChild(row);
}
function createTableCell(text, className) {
  const cell = document.createElement("td");
  cell.className = className;
  cell.textContent = text;
  return cell;
}
function updateModelDescription(el2, state2) {
  if (!el2.modelDescription) return;
  if (state2.modelType === "hybrid") {
    el2.modelDescription.textContent = "PCHIP body with a calibrated Pareto tail. C^1 continuity holds for admissible, unclamped calibration; fallback exponents may introduce a derivative jump.";
  } else if (state2.modelType === "pchip") {
    el2.modelDescription.textContent = "Shape-preserving piecewise cubic Hermite interpolating polynomial (PCHIP) with harmonic slope weighting and iterative convexity cone projection.";
  } else {
    el2.modelDescription.textContent = "Natural C^2 cubic spline: smooth twice-differentiable polynomial solved via Thomas algorithm. May exhibit oscillatory overshoot on coarse data.";
  }
}
function collectValidationEntries(state2) {
  const entries = [];
  for (const err of state2.validation.errors) {
    entries.push({ label: "Knot Error:", message: err.message, isError: true });
  }
  if (state2.paramValidation.meanIncomeError) {
    entries.push({
      label: "Parameter Error:",
      message: state2.paramValidation.meanIncomeError,
      isError: true
    });
  }
  if (state2.paramValidation.povertyLineError) {
    entries.push({
      label: "Parameter Error:",
      message: state2.paramValidation.povertyLineError,
      isError: true
    });
  }
  if (state2.paramValidation.spliceError) {
    entries.push({
      label: "Splicing Error:",
      message: state2.paramValidation.spliceError,
      isError: true
    });
  }
  for (const warn of state2.validation.warnings) {
    entries.push({ label: "Warning:", message: warn, isError: false });
  }
  if (state2.paramValidation.povertyLineWarning) {
    entries.push({
      label: "Notice:",
      message: state2.paramValidation.povertyLineWarning,
      isError: false
    });
  }
  return entries;
}
function setStatusBadge(badge, status, text, title) {
  if (!badge) return;
  badge.className = status === "pass" ? "badge badge-dark" : "badge badge-error";
  badge.textContent = text;
  if (title) {
    badge.title = title;
  } else {
    badge.removeAttribute("title");
  }
}
function renderValidationErrorBadge(el2, state2) {
  const errors = collectValidationEntries(state2).filter((entry) => entry.isError).map((entry) => entry.message);
  if (errors.length === 0) {
    setStatusBadge(el2.badgeStatus, "error", "Validation error");
    return;
  }
  const summary = errors.length === 1 ? errors[0] : `${errors[0]} (+${errors.length - 1} more)`;
  setStatusBadge(el2.badgeStatus, "error", summary, errors.join("\n"));
}
function updateAlerts(el2, state2) {
  if (!el2.alertContainer || !el2.alertContent) return;
  el2.alertContent.replaceChildren();
  const entries = collectValidationEntries(state2);
  if (entries.length > 0) {
    el2.alertContainer.style.display = "block";
    for (const entry of entries) {
      appendAlertLine(el2.alertContent, entry.label, entry.message);
    }
  } else {
    el2.alertContainer.style.display = "none";
  }
}
function renderMacroMetrics(el2, state2, metrics) {
  if (el2.outGini) el2.outGini.textContent = metrics.giniIndex.toFixed(4);
  if (el2.outGastwirth) {
    el2.outGastwirth.textContent = `[${state2.currentGastwirth.lowerBound.toFixed(4)}, ${state2.currentGastwirth.upperBound.toFixed(4)}]`;
  }
  if (el2.outPalma) {
    el2.outPalma.textContent = isFinite(metrics.palmaRatio) ? metrics.palmaRatio.toFixed(2) : "N/A";
  }
  if (el2.outSen) {
    el2.outSen.textContent = `${Math.round(metrics.senWelfareIndex).toLocaleString()} ${state2.currency}`;
  }
  if (el2.outHeadcount) {
    el2.outHeadcount.textContent = `${(state2.currentHeadcount * 100).toFixed(1)}%`;
  }
  if (el2.outAlpha) {
    if (state2.modelType === "hybrid" && state2.currentModel instanceof HybridLorenzCurve) {
      el2.outAlpha.textContent = state2.currentModel.getTailAlpha().toFixed(2);
    } else {
      el2.outAlpha.textContent = "N/A";
    }
  }
  if (el2.outBenchmarkGini && el2.labelBenchmarkGini && el2.outErrorGini && el2.labelErrorGini) {
    if (state2.benchmarkGini !== null) {
      const trueG = state2.benchmarkGini;
      const diff = metrics.giniIndex - trueG;
      const relErr = Math.abs(diff) / trueG * 100;
      const sign = diff >= 0 ? "+" : "";
      if (state2.benchmarkType === "synthetic") {
        el2.labelBenchmarkGini.textContent = "Analytical Gini (G*)";
        el2.outBenchmarkGini.textContent = `${trueG.toFixed(4)}`;
        el2.labelErrorGini.textContent = "Estimation Error (|\u0394G|)";
        el2.outErrorGini.textContent = `${sign}${diff.toFixed(4)} (${relErr.toFixed(2)}%)`;
      } else {
        el2.labelBenchmarkGini.textContent = "Official Agency Gini";
        el2.outBenchmarkGini.textContent = `${trueG.toFixed(4)}`;
        el2.labelErrorGini.textContent = "Disparity vs Official";
        el2.outErrorGini.textContent = `${sign}${diff.toFixed(4)} (${relErr.toFixed(2)}%)`;
      }
    } else {
      el2.labelBenchmarkGini.textContent = "Benchmark Ground Truth";
      el2.outBenchmarkGini.textContent = "N/A (Custom Data)";
      el2.labelErrorGini.textContent = "Approximate Interval Width";
      el2.outErrorGini.textContent = state2.currentGastwirth.intervalWidth.toFixed(4);
    }
  }
  if (el2.outTop1AndElasticity && el2.outTop10And01) {
    if (metrics.topIncomeShares) {
      const t1 = (metrics.topIncomeShares.top1PercentShare * 100).toFixed(2);
      const t10 = (metrics.topIncomeShares.top10PercentShare * 100).toFixed(1);
      const t01 = (metrics.topIncomeShares.top01PercentShare * 100).toFixed(2);
      const ez = metrics.povertyElasticities ? metrics.povertyElasticities.elasticityZ.toFixed(2) : "N/A";
      el2.outTop1AndElasticity.textContent = `${t1}% (\u03B5_z: +${ez})`;
      el2.outTop10And01.textContent = `${t10}% / ${t01}%`;
    } else {
      el2.outTop1AndElasticity.textContent = "\u2014";
      el2.outTop10And01.textContent = "\u2014";
    }
  }
  if (state2.currentGastwirth.isCertified) {
    setStatusBadge(el2.badgeStatus, "pass", "Within approximate interval");
  } else {
    const boundsMsg = `Outside Gastwirth bounds: Gini ${metrics.giniIndex.toFixed(4)} not in [${state2.currentGastwirth.lowerBound.toFixed(4)}, ${state2.currentGastwirth.upperBound.toFixed(4)}]`;
    setStatusBadge(el2.badgeStatus, "error", boundsMsg, boundsMsg);
  }
}
function renderModelSelectionTable(el2, comparison) {
  if (el2.modelSelectionTableBody) {
    el2.modelSelectionTableBody.replaceChildren();
    for (const rec of comparison) {
      const tr = document.createElement("tr");
      const isBest = rec.deltaAic === 0;
      if (isBest) tr.className = "best-model-row";
      const deltaAicStr = rec.deltaAic === 0 ? "0.00" : `+${rec.deltaAic.toFixed(2)}`;
      const weightPct = `${(rec.akaikeWeight * 100).toFixed(1)}%`;
      const evidenceStr = isFinite(rec.evidenceRatio) ? rec.evidenceRatio <= 1.01 ? "1.0\xD7" : `${rec.evidenceRatio.toFixed(1)}\xD7` : "\u2014";
      const nameCell = document.createElement("td");
      nameCell.className = "model-name";
      nameCell.appendChild(document.createTextNode(rec.modelName));
      if (isBest) {
        nameCell.appendChild(document.createTextNode(" "));
        const badge = document.createElement("span");
        badge.className = "badge badge-secondary ms-1";
        badge.style.fontSize = "0.62rem";
        badge.textContent = "Lowest AICc";
        nameCell.appendChild(badge);
      }
      tr.appendChild(nameCell);
      tr.appendChild(createTableCell(String(rec.parameterCount), "text-center font-monospace"));
      tr.appendChild(
        createTableCell(`${(rec.rmse * 1e4).toFixed(2)}\u2031`, "text-end font-monospace")
      );
      tr.appendChild(createTableCell(rec.logLikelihood.toFixed(2), "text-end font-monospace"));
      tr.appendChild(createTableCell(rec.aicc.toFixed(2), "text-end font-monospace"));
      tr.appendChild(createTableCell(deltaAicStr, "text-end font-monospace"));
      tr.appendChild(createTableCell(weightPct, "text-end font-monospace"));
      tr.appendChild(createTableCell(evidenceStr, "text-end font-monospace"));
      el2.modelSelectionTableBody.appendChild(tr);
    }
  }
  if (el2.badgeBestModel && comparison.length > 0) {
    const best = comparison[0];
    el2.badgeBestModel.textContent = `Lowest In-Sample AICc: ${best.modelName} (w\u1D62 = ${(best.akaikeWeight * 100).toFixed(1)}%)`;
  }
}
