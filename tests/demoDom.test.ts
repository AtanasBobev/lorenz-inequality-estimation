import { describe, it, expect } from "vitest";
import { loadPreset } from "../demo/src/presets.js";
import { evaluateInequality, evaluateModelSelection } from "../demo/src/engineBridge.js";
import {
  updateModelDescription,
  renderMacroMetrics,
  renderModelSelectionTable,
  renderLoocvTable,
  updateAlerts,
  showInlineError,
  renderValidationErrorBadge
} from "../demo/src/metricsRenderer.js";
import { renderInterpretation, clearInterpretation } from "../demo/src/interpretationRenderer.js";
import { DemoElements } from "../demo/src/domElements.js";
import { AppState, ModelType } from "../demo/src/types.js";

class MockElement {
  public textContent: string | null = "";
  public className = "";
  public title = "";
  public style: Record<string, string> = {};
  public children: MockElement[] = [];

  public appendChild(child: MockElement): MockElement {
    this.children.push(child);
    return child;
  }

  public replaceChildren(...nodes: MockElement[]): void {
    this.children = [...nodes];
    this.textContent = nodes.map((n) => n.allText()).join("");
  }

  public removeAttribute(name: string): void {
    if (name === "title") this.title = "";
  }

  public allText(): string {
    if (this.children.length === 0) return this.textContent ?? "";
    return this.children.map((c) => c.allText()).join("");
  }
}

function installMinimalDom() {
  const prev = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    createElement: () => new MockElement(),
    createTextNode: (text: string) => {
      const el = new MockElement();
      el.textContent = text;
      return el;
    }
  };
  return () => {
    (globalThis as { document?: unknown }).document = prev;
  };
}

function createElements(): Record<string, MockElement> {
  const keys = [
    "datasetConcept",
    "alertContainer",
    "alertContent",
    "outGini",
    "outGastwirth",
    "outPalma",
    "outSen",
    "outHeadcount",
    "outPovertyGap",
    "outTheilAtkinson",
    "outAlpha",
    "outBenchmarkGini",
    "outErrorGini",
    "outTop1AndElasticity",
    "outTop10And01",
    "labelBenchmarkGini",
    "labelErrorGini",
    "badgeStatus",
    "modelDescription",
    "modelSelectionTableBody",
    "loocvTableBody",
    "badgeBestModel",
    "outInterpretation"
  ];
  const map: Record<string, MockElement> = {};
  for (const k of keys) map[k] = new MockElement();
  return map;
}

describe("Demo DOM renderers", () => {
  it("renders plain-language descriptions, metrics, interpretation, LOOCV, and inline errors", () => {
    const restore = installMinimalDom();
    try {
      const elems = createElements();
      const el = elems as unknown as DemoElements;
      const preset = loadPreset("bg_nsi_2022");
      const state: AppState = {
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
          lowerBound: 0.35,
          upperBound: 0.39,
          intervalWidth: 0.04,
          estimatedGini: 0.36,
          isCertified: true,
          maxError: 0.02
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
        benchmarkType: preset.benchmarkType,
        incomeConceptLabel: preset.incomeConceptLabel
      };

      for (const method of ["hybrid", "gpc", "pchip", "cubicspline"] as ModelType[]) {
        state.modelType = method;
        updateModelDescription(el, state);
        expect(elems.modelDescription.textContent?.length).toBeGreaterThan(20);

        const res = evaluateInequality(state);
        state.currentModel = res.model;
        state.currentGastwirth = res.metrics.gastwirthCertificate;
        state.currentHeadcount = res.metrics.povertyHeadcount ?? 0;

        renderMacroMetrics(el, state, res.metrics);
        renderInterpretation(el.outInterpretation, state, res.metrics);
        expect(elems.outGini.textContent).toMatch(/^0\.\d{4}$/);
        expect(elems.outPovertyGap.textContent).toContain("FGT₂");
        expect(elems.outTheilAtkinson.textContent).toContain("/");
        expect(elems.outInterpretation.allText()).toContain("Gini index");
      }

      const ms = evaluateModelSelection(state);
      renderModelSelectionTable(el, ms.comparison);
      renderLoocvTable(el, ms.crossValidation);
      expect(elems.modelSelectionTableBody.children.length).toBe(4);
      expect(elems.loocvTableBody.children.length).toBe(4);

      showInlineError(el, "File error:", "Bad CSV");
      expect(elems.alertContainer.style.display).toBe("block");
      expect(elems.alertContent.allText()).toContain("Bad CSV");

      updateAlerts(el, state);
      expect(elems.alertContainer.style.display).toBe("none");

      state.validation = {
        isValid: false,
        errors: [{ rowIndex: 1, field: "p", message: "Invalid knot" }],
        warnings: []
      };
      renderValidationErrorBadge(el, state);
      expect(elems.badgeStatus.className).toBe("badge badge-error");

      clearInterpretation(el.outInterpretation);
      expect(elems.outInterpretation.allText()).toContain("plain-English");
    } finally {
      restore();
    }
  });
});
