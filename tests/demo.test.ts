import { describe, expect, it } from "vitest";
import {
  validateQuantilePoints,
  validateEconomicParameters,
  autoRepairQuantiles
} from "../demo/src/validation.js";
import { loadPreset } from "../demo/src/presets.js";
import { evaluateInequality, evaluateModelSelection } from "../demo/src/engineBridge.js";
import { parseRawContent } from "../demo/src/fileIngestion.js";
import { AppState } from "../demo/src/types.js";

function createTestState(presetKey: string = "bg_nsi_2022"): AppState {
  const preset = loadPreset(presetKey);
  return {
    dataset: {
      meanIncome: preset.dataset.meanIncome,
      points: preset.dataset.points.map((pt) => ({ ...pt }))
    },
    currency: preset.currency,
    modelType: "hybrid",
    splicingThreshold: 0.9,
    povertyLine: preset.poverty,
    currentModel: null,
    currentHeadcount: 0,
    currentGastwirth: {
      lowerBound: 0,
      upperBound: 1,
      intervalWidth: 1,
      estimatedGini: 0.36,
      isCertified: true,
      maxError: 0.5
    },
    validation: { isValid: true, errors: [], warnings: [] },
    paramValidation: {
      meanIncomeError: null,
      povertyLineError: null,
      povertyLineWarning: null,
      spliceError: null,
      isValid: true
    },
    benchmarkGini: preset.benchmarkGini,
    benchmarkLabel: preset.benchmarkLabel,
    benchmarkType: preset.benchmarkType
  };
}

describe("Demo UI validation, presets, ingestion, and engine bridge", () => {
  it("validates well-formed quantile points and catches ordering/sub-diagonal errors", () => {
    const preset = loadPreset("bg_nsi_2022");
    expect(validateQuantilePoints(preset.dataset.points).isValid).toBe(true);

    const invalid = validateQuantilePoints([
      { populationShare: 0, incomeShare: 0 },
      { populationShare: 0.5, incomeShare: 0.6 },
      { populationShare: 1, incomeShare: 1 }
    ]);
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it("auto-repairs unsorted or non-convex quantile points", () => {
    const broken = [
      { populationShare: 0, incomeShare: 0 },
      { populationShare: 0.5, incomeShare: 0.55 },
      { populationShare: 0.2, incomeShare: 0.05 },
      { populationShare: 1, incomeShare: 1 }
    ];
    const repaired = autoRepairQuantiles(broken);
    expect(repaired[0]).toEqual({ populationShare: 0, incomeShare: 0 });
    expect(repaired[repaired.length - 1]).toEqual({ populationShare: 1, incomeShare: 1 });
    expect(validateQuantilePoints(repaired).isValid).toBe(true);
  });

  it("deduplicates crowded observations without producing reversed population shares", () => {
    const repaired = autoRepairQuantiles([
      { populationShare: 0, incomeShare: 0 },
      { populationShare: 0.99, incomeShare: 0.8 },
      { populationShare: 0.99, incomeShare: 0.9 },
      { populationShare: 0.99, incomeShare: 0.95 },
      { populationShare: 1, incomeShare: 1 }
    ]);
    expect(validateQuantilePoints(repaired).isValid).toBe(true);
    expect(repaired).toHaveLength(3);

    // 2-row anchor-only table restores a valid 3-row curve
    const twoRow = autoRepairQuantiles([
      { populationShare: 0, incomeShare: 0 },
      { populationShare: 1, incomeShare: 1 }
    ]);
    expect(validateQuantilePoints(twoRow).isValid).toBe(true);
    expect(twoRow).toHaveLength(3);
  });

  it("validates economic parameters and warns on extreme poverty lines", () => {
    expect(validateEconomicParameters(5000, 3000, 0.8).isValid).toBe(true);
    expect(validateEconomicParameters(-10, 3000, 0.8).isValid).toBe(false);
    expect(validateEconomicParameters(5000, 3000, 0.99).isValid).toBe(false);
    expect(validateEconomicParameters(5000, 50000, 0.8).povertyLineWarning).not.toBeNull();
  });

  it("evaluates inequality metrics and model selection via engineBridge", () => {
    const state = createTestState("us_census_2022");
    const evalResult = evaluateInequality(state);
    expect(evalResult.metrics.gastwirthCertificate.isCertified).toBe(true);

    const msResult = evaluateModelSelection(state);
    expect(msResult.comparison.length).toBeGreaterThanOrEqual(2);
    expect(msResult.knotOptimization.optimalAlpha).toBeGreaterThan(1);
  });

  it("parses raw CSV content cleanly in demo fileIngestion", () => {
    const parsed = parseRawContent("0.2,0.05\n0.5,0.2\n0.8,0.5", "test.csv", 10000);
    expect(parsed.success).toBe(true);
    expect(parsed.dataset?.points.length).toBe(5);

    const empty = parseRawContent("", "empty.csv", 10000);
    expect(empty.success).toBe(false);

    // World Bank indicator fallback
    const wb = parseRawContent("Q1,10\nQ2,15\nQ3,19\nQ4,23\nQ5,33", "wb.csv", 10000);
    expect(wb.success).toBe(true);
    expect(wb.dataset?.points.length).toBe(6);

    // Income bracket fallback
    const br = parseRawContent(
      "0,10000,40,6000\n10000,25000,40,17000\n25000,+,20,50000",
      "br.csv",
      10000
    );
    expect(br.success).toBe(true);
    expect(br.dataset?.meanIncome).toBeCloseTo(19200, 1);

    // Nonsensical JSON null array fails cleanly
    const nulls = parseRawContent("[null, null]", "bad.json", 10000);
    expect(nulls.success).toBe(false);
    expect(nulls.errorMessage).toContain("Invalid quantile object");
  });

  it("loads, validates, and evaluates all newly added international presets", () => {
    for (const key of ["no_wb_2022", "de_wb_2022", "br_wb_2022", "za_wb_2014"]) {
      const preset = loadPreset(key);
      expect(validateQuantilePoints(preset.dataset.points).isValid).toBe(true);
      const state = createTestState(key);
      const evalResult = evaluateInequality(state);
      expect(evalResult.metrics.gastwirthCertificate.isCertified).toBe(true);
    }
  });
});
