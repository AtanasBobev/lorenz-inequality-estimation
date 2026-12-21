"use strict";
// demo/src/eventHandlers.ts
function bindDemoEvents(el2, state2, cb) {
  if (el2.selectPreset) {
    const onPreset = () => cb.applyPreset(el2.selectPreset.value);
    el2.selectPreset.addEventListener("change", onPreset);
    el2.selectPreset.addEventListener("input", onPreset);
  }
  if (el2.selectModelType) {
    el2.selectModelType.addEventListener("change", (e) => {
      state2.modelType = e.target.value;
      cb.recompute();
    });
  }
  if (el2.rangeSplice) {
    const onRangeSplice = (e) => {
      cb.clearOptimalKnotBadge();
      cb.syncSplicingThreshold(parseFloat(e.target.value));
    };
    el2.rangeSplice.addEventListener("input", onRangeSplice);
    el2.rangeSplice.addEventListener("change", onRangeSplice);
  }
  if (el2.numSplice) {
    const onNumSplice = (e) => {
      cb.clearOptimalKnotBadge();
      const val = parseFloat(e.target.value);
      if (!isNaN(val)) cb.syncSplicingThreshold(val);
    };
    el2.numSplice.addEventListener("input", onNumSplice);
    el2.numSplice.addEventListener("change", onNumSplice);
  }
  if (el2.inputPoverty) {
    const onPoverty = (e) => {
      const val = parseFloat(e.target.value);
      state2.povertyLine = isNaN(val) ? 0 : val;
      cb.recompute();
    };
    el2.inputPoverty.addEventListener("input", onPoverty);
    el2.inputPoverty.addEventListener("change", onPoverty);
  }
  if (el2.inputMeanIncome) {
    const onMean = (e) => {
      const val = parseFloat(e.target.value);
      state2.dataset.meanIncome = isNaN(val) ? 0 : val;
      cb.recompute();
    };
    el2.inputMeanIncome.addEventListener("input", onMean);
    el2.inputMeanIncome.addEventListener("change", onMean);
  }
  if (el2.btnAddRow) {
    el2.btnAddRow.addEventListener("click", () => {
      const pts = state2.dataset.points;
      const lastSec = pts[pts.length - 2];
      const newP = lastSec ? (lastSec.populationShare + 1) / 2 : 0.5;
      const newL = lastSec ? (lastSec.incomeShare + 1) / 2 : 0.5;
      cb.clearBenchmark();
      pts.splice(pts.length - 1, 0, { populationShare: newP, incomeShare: newL });
      pts.sort((a, b) => a.populationShare - b.populationShare);
      cb.updateTable();
      cb.recompute();
    });
  }
  if (el2.btnAutoRepair) {
    el2.btnAutoRepair.addEventListener("click", () => {
      cb.clearBenchmark();
      state2.dataset.points = autoRepairQuantiles(state2.dataset.points);
      if (isNaN(state2.splicingThreshold) || state2.splicingThreshold < 0.6 || state2.splicingThreshold > 0.95) {
        cb.syncSplicingThreshold(0.8);
      }
      if (isNaN(state2.dataset.meanIncome) || state2.dataset.meanIncome <= 0) {
        const defaultMean = 5032;
        state2.dataset.meanIncome = defaultMean;
        if (el2.inputMeanIncome) {
          el2.inputMeanIncome.value = String(defaultMean);
          el2.inputMeanIncome.setAttribute("value", String(defaultMean));
        }
      }
      if (isNaN(state2.povertyLine) || state2.povertyLine <= 0) {
        const defaultPov = 3092;
        state2.povertyLine = defaultPov;
        if (el2.inputPoverty) {
          el2.inputPoverty.value = String(defaultPov);
          el2.inputPoverty.setAttribute("value", String(defaultPov));
        }
      }
      cb.updateTable();
      cb.recompute();
      const btn = el2.btnAutoRepair;
      const origText = btn.textContent || "Auto-Repair Knots";
      btn.textContent = "Repaired";
      btn.classList.add("btn-outline-light");
      btn.classList.remove("btn-dark");
      setTimeout(() => {
        btn.textContent = origText;
        btn.classList.remove("btn-outline-light");
        btn.classList.add("btn-dark");
      }, 1200);
    });
  }
  if (el2.btnTogglePaste && el2.boxPasteArea) {
    el2.btnTogglePaste.addEventListener("click", () => {
      const isHidden = el2.boxPasteArea.style.display === "none";
      el2.boxPasteArea.style.display = isHidden ? "block" : "none";
      el2.btnTogglePaste.setAttribute("aria-expanded", String(isHidden));
      el2.btnTogglePaste.textContent = isHidden ? "Close paste" : "Paste data";
    });
  }
  if (el2.btnApplyPaste && el2.txtRawInput) {
    el2.btnApplyPaste.addEventListener("click", () => {
      const res = parseRawContent(
        el2.txtRawInput.value,
        "manual_entry.csv",
        state2.dataset.meanIncome || 1e4
      );
      if (res.success && res.dataset) {
        state2.dataset = {
          meanIncome: res.dataset.meanIncome,
          points: res.dataset.points.map((pt) => ({ ...pt }))
        };
        state2.benchmarkGini = null;
        state2.benchmarkLabel = null;
        state2.benchmarkType = null;
        if (el2.boxPasteArea) el2.boxPasteArea.style.display = "none";
        if (el2.btnTogglePaste) el2.btnTogglePaste.textContent = "Paste data";
        el2.btnTogglePaste?.setAttribute("aria-expanded", "false");
        cb.clearOptimalKnotBadge();
        cb.updateTable();
        cb.recompute();
      } else {
        alert("Failed to parse content: " + (res.errorMessage || "Unknown error."));
      }
    });
  }
  setupFileInput(
    el2.fileInput,
    () => state2.dataset.meanIncome || 1e4,
    (res) => {
      if (res.success && res.dataset) {
        cb.clearOptimalKnotBadge();
        state2.dataset = {
          meanIncome: res.dataset.meanIncome,
          points: res.dataset.points.map((pt) => ({ ...pt }))
        };
        state2.benchmarkGini = null;
        state2.benchmarkLabel = null;
        state2.benchmarkType = null;
        cb.updateTable();
        cb.recompute();
      } else {
        alert("File error: " + (res.errorMessage || "Could not read data."));
      }
    }
  );
  if (el2.btnAutoSelectKnot) {
    el2.btnAutoSelectKnot.addEventListener("click", () => {
      try {
        const msResult = evaluateModelSelection(state2);
        const optKnot = msResult.knotOptimization.optimalKnot;
        cb.syncSplicingThreshold(optKnot);
        if (el2.badgeOptimalKnot) {
          el2.badgeOptimalKnot.textContent = `Optimal p* = ${optKnot.toFixed(2)} | Score ${msResult.knotOptimization.minScore.toFixed(1)}, \u03B1 = ${msResult.knotOptimization.optimalAlpha.toFixed(2)}`;
          el2.badgeOptimalKnot.style.display = "inline-block";
        }
        cb.recompute();
      } catch (optErr) {
        console.error("Auto knot selection failed:", optErr);
        cb.clearOptimalKnotBadge();
        alert(
          optErr instanceof Error ? optErr.message : "Could not select an admissible splice knot."
        );
      }
    });
  }
  window.addEventListener("resize", () => {
    renderLorenzChart(el2.canvasLorenz, state2);
    renderDerivativeChart(el2.canvasDerivative, state2);
  });
}
