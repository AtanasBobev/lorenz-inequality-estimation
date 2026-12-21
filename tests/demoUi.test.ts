import { describe, it, expect } from "vitest";
import { renderExplainerDiagrams } from "../demo/src/explainerDiagrams.js";
import { renderLorenzChart } from "../demo/src/charts/lorenzChart.js";
import { renderDerivativeChart } from "../demo/src/charts/derivativeChart.js";
import { renderMacroMetrics, updateAlerts } from "../demo/src/metricsRenderer.js";
import { evaluateInequality } from "../demo/src/engineBridge.js";
import { loadPreset } from "../demo/src/presets.js";
import { parseRawContent } from "../demo/src/fileIngestion.js";
import { autoRepairQuantiles, validateQuantilePoints } from "../demo/src/validation.js";
import { DemoElements } from "../demo/src/domElements.js";
import { AppState } from "../demo/src/types.js";

class MockNode {
  public tagName: string;
  public textContent: string | null = "";
  public className = "";
  public title = "";
  public style: Record<string, string> = {};
  public attrs = new Map<string, string>();
  public children: MockNode[] = [];

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  public setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }

  public getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  public removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  public appendChild(child: MockNode): MockNode {
    this.children.push(child);
    return child;
  }

  public replaceChildren(...nodes: MockNode[]): void {
    this.children = [...nodes];
  }

  public allText(): string {
    if (this.children.length === 0) return this.textContent ?? "";
    return this.children.map((c) => c.allText()).join("");
  }

  public findBadAttrs(out: string[] = []): string[] {
    for (const [k, v] of this.attrs.entries()) {
      if (v.includes("NaN") || v.includes("undefined")) {
        out.push(`${this.tagName}[${k}="${v}"]`);
      }
    }
    for (const c of this.children) c.findBadAttrs(out);
    return out;
  }
}

function createMockCanvas(): {
  canvas: HTMLCanvasElement;
  badCoords: string[];
} {
  const badCoords: string[] = [];
  const checkNums = (name: string, vals: number[]) => {
    for (const v of vals) {
      if (!Number.isFinite(v)) badCoords.push(`${name}(${vals.join(",")})`);
    }
  };
  const ctx = {
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    setTransform: () => {},
    scale: () => {},
    clearRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: (x: number, y: number) => checkNums("moveTo", [x, y]),
    lineTo: (x: number, y: number) => checkNums("lineTo", [x, y]),
    stroke: () => {},
    fill: () => {},
    setLineDash: () => {},
    fillText: (_t: string, x: number, y: number) => checkNums("fillText", [x, y]),
    fillRect: (x: number, y: number, w: number, h: number) => checkNums("fillRect", [x, y, w, h]),
    strokeRect: (x: number, y: number, w: number, h: number) =>
      checkNums("strokeRect", [x, y, w, h]),
    rect: (x: number, y: number, w: number, h: number) => checkNums("rect", [x, y, w, h]),
    arc: (x: number, y: number, r: number) => checkNums("arc", [x, y, r]),
    measureText: (t: string) => ({ width: t.length * 7 }),
    save: () => {},
    restore: () => {},
    translate: (x: number, y: number) => checkNums("translate", [x, y]),
    rotate: () => {}
  };
  const canvas = {
    width: 0,
    height: 0,
    getBoundingClientRect: () => ({ width: 730, height: 420 }),
    getContext: () => ctx
  } as unknown as HTMLCanvasElement;
  return { canvas, badCoords };
}

function makeState(presetKey: string): AppState {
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
    benchmarkType: preset.benchmarkType,
    incomeConceptLabel: preset.incomeConceptLabel
  };
}

describe("Browser UI diagrams, charts, diagnostics, and adversarial fuzzing", () => {
  it("renders all 9 inline SVG explainer diagrams without NaN or undefined attributes", () => {
    const ids = [
      "diagram-human-inequality",
      "diagram-gini-scale",
      "diagram-lorenz-curve",
      "diagram-grouped-data",
      "diagram-chords",
      "diagram-cubic-spline",
      "diagram-pchip",
      "diagram-pareto-tail",
      "diagram-gini-vs-welfare"
    ];
    const hosts = new Map<string, MockNode>();
    for (const id of ids) hosts.set(id, new MockNode("div"));

    const prevDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      getElementById: (id: string) => hosts.get(id) ?? null,
      createElementNS: (_ns: string, tag: string) => new MockNode(tag)
    };
    try {
      renderExplainerDiagrams();
      for (const id of ids) {
        const host = hosts.get(id)!;
        expect(host.children.length).toBe(1);
        const svg = host.children[0];
        expect(svg.tagName).toBe("svg");
        expect(svg.children.length).toBeGreaterThan(3);
        expect(svg.findBadAttrs()).toEqual([]);
      }
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  });

  it("renders Lorenz and derivative charts cleanly on valid and adversarial states", () => {
    const prevWin = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { devicePixelRatio: 2 };
    try {
      const state = makeState("bg_nsi_2022");
      const res = evaluateInequality(state);
      state.currentModel = res.model;
      state.currentHeadcount = res.metrics.povertyHeadcount ?? 0.3;
      state.compareModel = evaluateInequality(makeState("bg_pr_1989")).model;
      state.hoverP = 0.5;

      const lorenz = createMockCanvas();
      const deriv = createMockCanvas();
      renderLorenzChart(lorenz.canvas, state);
      renderDerivativeChart(deriv.canvas, state);
      expect(lorenz.badCoords).toEqual([]);
      expect(deriv.badCoords).toEqual([]);

      // Adversarial state with NaN / Infinity / huge negative values
      const badState: AppState = {
        ...state,
        dataset: {
          meanIncome: 1000,
          points: [
            { populationShare: Number.NaN, incomeShare: 0 },
            { populationShare: -999, incomeShare: Number.POSITIVE_INFINITY },
            { populationShare: 0.5, incomeShare: 0.2 },
            { populationShare: 1.0, incomeShare: 1.0 }
          ]
        },
        validation: {
          isValid: false,
          errors: [{ rowIndex: 0, field: "p", message: "Bad" }],
          warnings: []
        }
      };
      const badLorenz = createMockCanvas();
      const badDeriv = createMockCanvas();
      renderLorenzChart(badLorenz.canvas, badState);
      renderDerivativeChart(badDeriv.canvas, badState);
      expect(badLorenz.badCoords).toEqual([]);
      expect(badDeriv.badCoords).toEqual([]);
    } finally {
      (globalThis as { window?: unknown }).window = prevWin;
    }
  });

  it("surfaces equality linear-tail label and non-convexity/fallback diagnostic notices", () => {
    const prevDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: (tag: string) => new MockNode(tag),
      createTextNode: (text: string) => {
        const node = new MockNode("#text");
        node.textContent = text;
        return node;
      }
    };
    try {
      const alertContainer = new MockNode("div");
      const alertContent = new MockNode("div");
      const outAlpha = new MockNode("td");
      const el = {
        alertContainer,
        alertContent,
        outAlpha
      } as unknown as DemoElements;

      // Exact equality hybrid model -> infinity alpha label, zero warnings
      const eqState = makeState("bg_nsi_2022");
      eqState.splicingThreshold = 0.8;
      eqState.dataset = {
        meanIncome: 10000,
        points: [
          { populationShare: 0, incomeShare: 0 },
          { populationShare: 0.5, incomeShare: 0.5 },
          { populationShare: 1, incomeShare: 1 }
        ]
      };
      const eqRes = evaluateInequality(eqState);
      eqState.currentModel = eqRes.model;
      renderMacroMetrics(el, eqState, eqRes.metrics);
      updateAlerts(el, eqState);
      expect(outAlpha.textContent).toBe("∞ (equality)");
      expect(alertContainer.style.display).toBe("none");

      // Non-convex + steep-mid hybrid -> surfaces plain-English notices
      const kinkState = makeState("bg_nsi_2022");
      kinkState.splicingThreshold = 0.8;
      kinkState.dataset = {
        meanIncome: 10000,
        points: [
          { populationShare: 0, incomeShare: 0 },
          { populationShare: 0.2, incomeShare: 0 },
          { populationShare: 0.5, incomeShare: 0.35 },
          { populationShare: 0.8, incomeShare: 0.4 },
          { populationShare: 1, incomeShare: 1 }
        ]
      };
      const kinkRes = evaluateInequality(kinkState);
      kinkState.currentModel = kinkRes.model;
      updateAlerts(el, kinkState);
      expect(alertContainer.style.display).toBe("block");
      expect(alertContent.allText()).toContain("decreasing slopes");
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  });

  it("rejects adversarial paste inputs and repairs collapsed tables deterministically", () => {
    const attacks = [
      "",
      "not a csv\nhello world",
      "[null, null]",
      '{"p":[0,0.5,1],"L":[0,0.9,1]}',
      '{"p":[0,0.5,1],"L":[0,0.2,1],"meanIncome":-500}',
      '<img src=x onerror="window.__xss=1">,0.2\n0.5,0.2',
      "-999, -500\n999999999999, 888888888888",
      "0,0\n0.5,0.2\n0.5,0.3\n1,1"
    ];
    for (const payload of attacks) {
      const res = parseRawContent(payload, "fuzz.txt", 10000);
      expect(res.success).toBe(false);
      expect(res.errorMessage?.length).toBeGreaterThan(5);
    }

    const collapsed = autoRepairQuantiles([
      { populationShare: 0, incomeShare: 0 },
      { populationShare: 1, incomeShare: 1 }
    ]);
    expect(validateQuantilePoints(collapsed).isValid).toBe(true);
    expect(collapsed.length).toBe(3);

    const dupNaN = autoRepairQuantiles([
      { populationShare: 0, incomeShare: 0 },
      { populationShare: Number.NaN, incomeShare: Number.POSITIVE_INFINITY },
      { populationShare: 0.5, incomeShare: 0.9 },
      { populationShare: 1, incomeShare: 1 }
    ]);
    expect(validateQuantilePoints(dupNaN).isValid).toBe(true);
  });
});
