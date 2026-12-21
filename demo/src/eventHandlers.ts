import { DatasetParser } from "../../src/index.js";
import { evaluateInequality, evaluateModelSelection } from "./engineBridge.js";
import { renderLorenzChart } from "./charts/lorenzChart.js";
import { renderDerivativeChart } from "./charts/derivativeChart.js";
import { setupFileInput, parseRawContent } from "./fileIngestion.js";
import { autoRepairQuantiles } from "./validation.js";
import { showInlineError } from "./metricsRenderer.js";
import { loadPreset } from "./presets.js";
import { DemoElements } from "./domElements.js";
import { AppState, ModelType } from "./types.js";

export interface EventHandlerCallbacks {
  readonly recompute: () => void;
  readonly updateTable: () => void;
  readonly syncSplicingThreshold: (val: number) => void;
  readonly applyPreset: (key: string) => void;
  readonly clearOptimalKnotBadge: () => void;
  readonly clearBenchmark: () => void;
}

function updateHoverReadout(el: DemoElements, state: AppState): void {
  if (!el.chartHoverReadout) return;
  if (
    state.hoverP === undefined ||
    state.hoverP === null ||
    !state.currentModel ||
    !state.validation.isValid
  ) {
    el.chartHoverReadout.textContent = "Hover over either chart to inspect values at any point.";
    return;
  }
  const p = state.hoverP;
  const L = state.currentModel.evaluate(p);
  const y =
    state.currentModel.derivative(Math.min(0.999, Math.max(0.001, p))) * state.dataset.meanIncome;
  let text = `p = ${(p * 100).toFixed(1)}% · L(p) = ${(L * 100).toFixed(1)}% · y(p) ≈ ${Math.round(y).toLocaleString()} ${state.currency}`;
  if (state.compareModel) {
    const cmpL = state.compareModel.evaluate(p);
    text += ` · ${state.compareLabel ?? "Compare"}: ${(cmpL * 100).toFixed(1)}%`;
  }
  el.chartHoverReadout.textContent = text;
}

function updateComparisonState(el: DemoElements, state: AppState, key: string): void {
  state.comparePresetKey = key;
  if (!key) {
    state.compareModel = null;
    state.compareLabel = null;
    state.compareGini = null;
    if (el.compareLegendItem) el.compareLegendItem.style.display = "none";
    return;
  }
  const loaded = loadPreset(key);
  const evalState: AppState = {
    ...state,
    dataset: {
      meanIncome: loaded.dataset.meanIncome,
      points: loaded.dataset.points.map((pt) => ({ ...pt }))
    },
    splicingThreshold:
      loaded.dataset.points.length >= 3
        ? Math.max(
            0.6,
            Math.min(0.95, loaded.dataset.points[loaded.dataset.points.length - 2].populationShare)
          )
        : 0.8
  };
  const cmp = evaluateInequality(evalState);
  state.compareModel = cmp.model;
  state.compareLabel = loaded.benchmarkLabel ?? key;
  state.compareGini = cmp.metrics.giniIndex;
  if (el.compareLegendItem) {
    el.compareLegendItem.style.display = "inline-flex";
    const labelSpan = el.compareLegendItem.querySelector("span:last-child");
    if (labelSpan) {
      labelSpan.textContent = `${state.compareLabel} (Gini ${cmp.metrics.giniIndex.toFixed(3)})`;
    }
  }
}

export function bindDemoEvents(el: DemoElements, state: AppState, cb: EventHandlerCallbacks): void {
  if (el.selectPreset) {
    const onPreset = () => cb.applyPreset(el.selectPreset!.value);
    el.selectPreset.addEventListener("change", onPreset);
    el.selectPreset.addEventListener("input", onPreset);
  }

  if (el.selectComparePreset) {
    el.selectComparePreset.addEventListener("change", () => {
      updateComparisonState(el, state, el.selectComparePreset!.value);
      renderLorenzChart(el.canvasLorenz, state);
      updateHoverReadout(el, state);
    });
  }

  if (el.selectModelType) {
    el.selectModelType.addEventListener("change", (e: Event) => {
      state.modelType = (e.target as HTMLSelectElement).value as ModelType;
      if (state.comparePresetKey) {
        updateComparisonState(el, state, state.comparePresetKey);
      }
      cb.recompute();
    });
  }

  if (el.rangeSplice) {
    const onRangeSplice = (e: Event) => {
      cb.clearOptimalKnotBadge();
      cb.syncSplicingThreshold(parseFloat((e.target as HTMLInputElement).value));
    };
    el.rangeSplice.addEventListener("input", onRangeSplice);
    el.rangeSplice.addEventListener("change", onRangeSplice);
  }

  if (el.numSplice) {
    el.numSplice.addEventListener("input", (e: Event) => {
      cb.clearOptimalKnotBadge();
      const val = parseFloat((e.target as HTMLInputElement).value);
      state.splicingThreshold = val;
      cb.recompute();
    });
    el.numSplice.addEventListener("change", (e: Event) => {
      cb.clearOptimalKnotBadge();
      const val = parseFloat((e.target as HTMLInputElement).value);
      cb.syncSplicingThreshold(val);
    });
  }

  if (el.inputPoverty) {
    const onPoverty = (e: Event) => {
      const val = parseFloat((e.target as HTMLInputElement).value);
      state.povertyLine = isNaN(val) ? 0 : val;
      cb.recompute();
    };
    el.inputPoverty.addEventListener("input", onPoverty);
    el.inputPoverty.addEventListener("change", onPoverty);
  }

  if (el.inputMeanIncome) {
    const onMean = (e: Event) => {
      const val = parseFloat((e.target as HTMLInputElement).value);
      state.dataset.meanIncome = isNaN(val) ? 0 : val;
      cb.recompute();
    };
    el.inputMeanIncome.addEventListener("input", onMean);
    el.inputMeanIncome.addEventListener("change", onMean);
  }

  if (el.btnAddRow) {
    el.btnAddRow.addEventListener("click", () => {
      const pts = state.dataset.points;
      const lastSec = pts[pts.length - 2];
      const baseP =
        lastSec && Number.isFinite(lastSec.populationShare)
          ? Math.min(0.98, Math.max(0.01, lastSec.populationShare))
          : 0.5;
      const baseL =
        lastSec && Number.isFinite(lastSec.incomeShare)
          ? Math.min(baseP, Math.max(0, lastSec.incomeShare))
          : 0.25;
      const newP = Number(((baseP + 1.0) / 2).toFixed(3));
      const newL = Number(Math.min(newP, (baseL + 1.0) / 2).toFixed(3));

      cb.clearBenchmark();
      pts.splice(pts.length - 1, 0, { populationShare: newP, incomeShare: newL });
      pts.sort((a, b) => a.populationShare - b.populationShare);
      cb.updateTable();
      cb.recompute();
    });
  }

  if (el.btnAutoRepair) {
    el.btnAutoRepair.addEventListener("click", () => {
      cb.clearBenchmark();
      state.dataset.points = autoRepairQuantiles(state.dataset.points);

      if (
        isNaN(state.splicingThreshold) ||
        state.splicingThreshold < 0.6 ||
        state.splicingThreshold > 0.95
      ) {
        cb.syncSplicingThreshold(0.8);
      }

      if (isNaN(state.dataset.meanIncome) || state.dataset.meanIncome <= 0) {
        const defaultMean = 5032;
        state.dataset.meanIncome = defaultMean;
        if (el.inputMeanIncome) {
          el.inputMeanIncome.value = String(defaultMean);
          el.inputMeanIncome.setAttribute("value", String(defaultMean));
        }
      }

      if (isNaN(state.povertyLine) || state.povertyLine <= 0) {
        const defaultPov = 3092;
        state.povertyLine = defaultPov;
        if (el.inputPoverty) {
          el.inputPoverty.value = String(defaultPov);
          el.inputPoverty.setAttribute("value", String(defaultPov));
        }
      }

      cb.updateTable();
      cb.recompute();

      const btn = el.btnAutoRepair!;
      const origText = btn.textContent || "Auto-repair table";
      btn.textContent = "Repaired";
      setTimeout(() => {
        btn.textContent = origText;
      }, 1200);
    });
  }

  if (el.btnTogglePaste && el.boxPasteArea) {
    el.btnTogglePaste.addEventListener("click", () => {
      const isHidden = el.boxPasteArea!.style.display === "none";
      el.boxPasteArea!.style.display = isHidden ? "block" : "none";
      el.btnTogglePaste!.setAttribute("aria-expanded", String(isHidden));
      el.btnTogglePaste!.textContent = isHidden ? "Close paste" : "Paste data";
    });
  }

  if (el.btnApplyPaste && el.txtRawInput) {
    el.btnApplyPaste.addEventListener("click", () => {
      const res = parseRawContent(
        el.txtRawInput!.value,
        "manual_entry.csv",
        state.dataset.meanIncome || 10000
      );
      if (res.success && res.dataset) {
        state.dataset = {
          meanIncome: res.dataset.meanIncome,
          points: res.dataset.points.map((pt) => ({ ...pt }))
        };
        if (el.inputMeanIncome && Number.isFinite(res.dataset.meanIncome)) {
          const mv = String(Math.round(res.dataset.meanIncome));
          el.inputMeanIncome.value = mv;
          el.inputMeanIncome.setAttribute("value", mv);
        }
        if (state.dataset.points.length >= 3) {
          cb.syncSplicingThreshold(
            state.dataset.points[state.dataset.points.length - 2].populationShare
          );
        }
        cb.clearBenchmark();
        if (el.boxPasteArea) el.boxPasteArea.style.display = "none";
        if (el.btnTogglePaste) el.btnTogglePaste.textContent = "Paste data";
        el.btnTogglePaste?.setAttribute("aria-expanded", "false");
        cb.updateTable();
        cb.recompute();
      } else {
        showInlineError(el, "Paste error:", res.errorMessage || "Could not parse pasted data.");
      }
    });
  }

  setupFileInput(
    el.fileInput,
    () => state.dataset.meanIncome || 10000,
    (res) => {
      if (res.success && res.dataset) {
        cb.clearBenchmark();
        state.dataset = {
          meanIncome: res.dataset.meanIncome,
          points: res.dataset.points.map((pt) => ({ ...pt }))
        };
        if (el.inputMeanIncome && Number.isFinite(res.dataset.meanIncome)) {
          const mv = String(Math.round(res.dataset.meanIncome));
          el.inputMeanIncome.value = mv;
          el.inputMeanIncome.setAttribute("value", mv);
        }
        if (state.dataset.points.length >= 3) {
          cb.syncSplicingThreshold(
            state.dataset.points[state.dataset.points.length - 2].populationShare
          );
        }
        cb.updateTable();
        cb.recompute();
      } else {
        showInlineError(el, "File error:", res.errorMessage || "Could not read file.");
      }
    }
  );

  if (el.btnAutoSelectKnot) {
    el.btnAutoSelectKnot.addEventListener("click", () => {
      try {
        const msResult = evaluateModelSelection(state);
        const optKnot = msResult.knotOptimization.optimalKnot;
        cb.syncSplicingThreshold(optKnot);
        if (el.badgeOptimalKnot) {
          el.badgeOptimalKnot.textContent = `Suggested p* = ${optKnot.toFixed(2)} (α = ${msResult.knotOptimization.optimalAlpha.toFixed(2)})`;
          el.badgeOptimalKnot.style.display = "inline-block";
        }
        cb.recompute();
      } catch (optErr) {
        console.error("Auto knot selection failed:", optErr);
        cb.clearOptimalKnotBadge();
        showInlineError(
          el,
          "Join-point error:",
          optErr instanceof Error ? optErr.message : "Could not suggest a valid join point p*."
        );
      }
    });
  }

  if (el.btnExportCsv) {
    el.btnExportCsv.addEventListener("click", () => {
      const csv = DatasetParser.toCsv({
        p: state.dataset.points.map((pt) => pt.populationShare),
        L: state.dataset.points.map((pt) => pt.incomeShare),
        name: state.benchmarkLabel ?? "lorenz_data"
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "lorenz_quantiles.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  if (el.btnExportPng && el.canvasLorenz) {
    el.btnExportPng.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = el.canvasLorenz!.toDataURL("image/png");
      a.download = "lorenz_curve.png";
      a.click();
    });
  }

  const bindHover = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    canvas.addEventListener("pointermove", (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const p = (e.clientX - rect.left - 52) / Math.max(1, rect.width - 80);
      state.hoverP = p >= 0 && p <= 1 ? p : null;
      renderLorenzChart(el.canvasLorenz, state);
      renderDerivativeChart(el.canvasDerivative, state);
      updateHoverReadout(el, state);
    });
    canvas.addEventListener("pointerleave", () => {
      state.hoverP = null;
      renderLorenzChart(el.canvasLorenz, state);
      renderDerivativeChart(el.canvasDerivative, state);
      updateHoverReadout(el, state);
    });
  };
  bindHover(el.canvasLorenz);
  bindHover(el.canvasDerivative);

  document.addEventListener("click", (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const loadBtn = target?.closest("[data-load-preset]") as HTMLElement | null;
    const presetKey = loadBtn?.dataset.loadPreset;
    if (!presetKey) return;
    if (el.selectPreset) {
      el.selectPreset.value = presetKey;
    }
    cb.applyPreset(presetKey);
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
  });

  window.addEventListener("resize", () => {
    renderLorenzChart(el.canvasLorenz, state);
    renderDerivativeChart(el.canvasDerivative, state);
  });
}
