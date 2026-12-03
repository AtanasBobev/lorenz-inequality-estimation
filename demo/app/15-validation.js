"use strict";
// demo/src/validation.ts
function validateQuantilePoints(points) {
  const errors = [];
  const warnings = [];
  if (points.length < 3) {
    errors.push({
      rowIndex: 0,
      field: "all",
      message: `At least 3 quantile knots are required for spline interpolation. Currently provided: ${points.length}.`
    });
    return { isValid: false, errors, warnings };
  }
  if (Math.abs(points[0].populationShare) > 1e-6 || Math.abs(points[0].incomeShare) > 1e-6) {
    errors.push({
      rowIndex: 0,
      field: "all",
      message: "The initial knot must be anchored exactly at (p=0.00, L=0.00)."
    });
  }
  const lastIdx = points.length - 1;
  if (Math.abs(points[lastIdx].populationShare - 1) > 1e-6 || Math.abs(points[lastIdx].incomeShare - 1) > 1e-6) {
    errors.push({
      rowIndex: lastIdx,
      field: "all",
      message: "The terminal knot must be anchored exactly at (p=1.00, L=1.00)."
    });
  }
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (isNaN(pt.populationShare) || pt.populationShare < 0 || pt.populationShare > 1) {
      errors.push({
        rowIndex: i,
        field: "p",
        message: `Knot ${i + 1}: Population share p must be a number between 0.0 and 1.0.`
      });
    }
    if (isNaN(pt.incomeShare) || pt.incomeShare < 0 || pt.incomeShare > 1) {
      errors.push({
        rowIndex: i,
        field: "L",
        message: `Knot ${i + 1}: Income share L must be a number between 0.0 and 1.0.`
      });
    }
    if (pt.incomeShare > pt.populationShare + 1e-6) {
      errors.push({
        rowIndex: i,
        field: "L",
        message: `Knot ${i + 1}: Income share L (${pt.incomeShare.toFixed(3)}) exceeds population share p (${pt.populationShare.toFixed(3)}). This violates sub-diagonal property.`
      });
    }
    if (i > 0) {
      const prev = points[i - 1];
      if (pt.populationShare <= prev.populationShare) {
        errors.push({
          rowIndex: i,
          field: "p",
          message: `Knot ${i + 1}: Population share p (${pt.populationShare.toFixed(3)}) must be strictly greater than previous knot (${prev.populationShare.toFixed(3)}).`
        });
      } else if (pt.populationShare - prev.populationShare < 5e-3) {
        warnings.push(
          `Knot ${i + 1}: Distance to previous knot is very small (${(pt.populationShare - prev.populationShare).toFixed(4)}), which may produce steep local derivatives.`
        );
      }
      if (pt.incomeShare < prev.incomeShare - 1e-6) {
        errors.push({
          rowIndex: i,
          field: "L",
          message: `Knot ${i + 1}: Cumulative income share L (${pt.incomeShare.toFixed(3)}) cannot be less than previous knot (${prev.incomeShare.toFixed(3)}).`
        });
      }
    }
  }
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}
function validateEconomicParameters(meanIncome, povertyLine, splicePoint) {
  let meanIncomeError = null;
  let povertyLineError = null;
  let povertyLineWarning = null;
  let spliceError = null;
  if (isNaN(meanIncome) || !isFinite(meanIncome) || meanIncome <= 0) {
    meanIncomeError = "Mean income must be a strictly positive number.";
  }
  if (isNaN(povertyLine) || !isFinite(povertyLine) || povertyLine <= 0) {
    povertyLineError = "Poverty threshold must be a strictly positive number.";
  } else if (meanIncome > 0) {
    const ratio = povertyLine / meanIncome;
    if (ratio > 5) {
      povertyLineWarning = `Poverty line exceeds 500% of mean income (${(ratio * 100).toFixed(0)}%). Headcount will approach 100%.`;
    } else if (ratio < 0.05) {
      povertyLineWarning = `Poverty line is less than 5% of mean income. Headcount will approach 0%.`;
    }
  }
  if (isNaN(splicePoint) || !isFinite(splicePoint) || splicePoint < 0.5 || splicePoint > 0.98) {
    spliceError = "Pareto splicing threshold p* must lie between 0.50 and 0.98.";
  }
  return {
    meanIncomeError,
    povertyLineError,
    povertyLineWarning,
    spliceError,
    isValid: meanIncomeError === null && povertyLineError === null && spliceError === null
  };
}
function autoRepairQuantiles(points) {
  if (points.length < 2) {
    return [
      { populationShare: 0, incomeShare: 0 },
      { populationShare: 0.5, incomeShare: 0.25 },
      { populationShare: 1, incomeShare: 1 }
    ];
  }
  const interior = points.filter((pt, idx) => idx > 0 && idx < points.length - 1).map((pt) => ({
    populationShare: Math.min(
      0.99,
      Math.max(0.01, isNaN(pt.populationShare) ? 0.5 : pt.populationShare)
    ),
    incomeShare: Math.min(1, Math.max(0, isNaN(pt.incomeShare) ? 0.25 : pt.incomeShare))
  }));
  interior.sort((a, b) => a.populationShare - b.populationShare);
  const cleaned = [{ populationShare: 0, incomeShare: 0 }];
  let prevP = 0;
  let prevL = 0;
  for (const pt of interior) {
    let p = pt.populationShare;
    if (p <= prevP) {
      p = Math.min(0.98, prevP + 0.02);
    }
    const L = Math.min(p, Math.max(prevL, pt.incomeShare));
    cleaned.push({ populationShare: p, incomeShare: L });
    prevP = p;
    prevL = L;
  }
  cleaned.push({ populationShare: 1, incomeShare: 1 });
  return cleaned;
}

// demo/src/domElements.ts
function getDemoElements() {
  return {
    selectPreset: document.getElementById("selectPreset"),
    selectModelType: document.getElementById("selectModelType"),
    rangeSplice: document.getElementById("rangeSplice"),
    numSplice: document.getElementById("numSplice"),
    inputMeanIncome: document.getElementById("inputMeanIncome"),
    inputPoverty: document.getElementById("inputPoverty"),
    labelCurrency: document.getElementById("labelCurrency"),
    labelPovertyCurrency: document.getElementById("labelPovertyCurrency"),
    fileInput: document.getElementById("fileInput"),
    tableBody: document.getElementById("quantilesTableBody"),
    btnAddRow: document.getElementById("btnAddRow"),
    btnAutoRepair: document.getElementById("btnAutoRepair"),
    btnTogglePaste: document.getElementById("btnTogglePaste"),
    boxPasteArea: document.getElementById("boxPasteArea"),
    txtRawInput: document.getElementById("txtRawInput"),
    btnApplyPaste: document.getElementById("btnApplyPaste"),
    alertContainer: document.getElementById("alertContainer"),
    alertContent: document.getElementById("alertContent"),
    canvasLorenz: document.getElementById("canvasLorenz"),
    canvasDerivative: document.getElementById("canvasDerivative"),
    outGini: document.getElementById("outGini"),
    outGastwirth: document.getElementById("outGastwirth"),
    outPalma: document.getElementById("outPalma"),
    outSen: document.getElementById("outSen"),
    outHeadcount: document.getElementById("outHeadcount"),
    outAlpha: document.getElementById("outAlpha"),
    outBenchmarkGini: document.getElementById("outBenchmarkGini"),
    outErrorGini: document.getElementById("outErrorGini"),
    outTop1AndElasticity: document.getElementById("outTop1AndElasticity"),
    outTop10And01: document.getElementById("outTop10And01"),
    labelBenchmarkGini: document.getElementById("labelBenchmarkGini"),
    labelErrorGini: document.getElementById("labelErrorGini"),
    badgeStatus: document.getElementById("badgeStatus"),
    modelDescription: document.getElementById("modelDescription"),
    btnAutoSelectKnot: document.getElementById("btnAutoSelectKnot"),
    badgeOptimalKnot: document.getElementById("badgeOptimalKnot"),
    modelSelectionTableBody: document.getElementById("modelSelectionTableBody"),
    badgeBestModel: document.getElementById("badgeBestModel")
  };
}
