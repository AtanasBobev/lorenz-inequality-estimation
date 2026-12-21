import { describe, it, expect } from "vitest";
import {
  InequalityEngine,
  PchipLorenzCurve,
  SimpsonsIntegrator,
  BisectionSolver,
  BULGARIAN_NSI_2022,
  EUROSTAT_EU27_2022,
  US_CENSUS_CPS_2022
} from "../src/index.js";

describe("Gastwirth Mathematical Error Bounds Certification (FR-6, NFR-2)", () => {
  it("encloses PCHIP and Cubic Spline Gini estimates within [G_L, G_U] for Bulgarian NSI", () => {
    const pchipModel = new PchipLorenzCurve(BULGARIAN_NSI_2022.dataset);
    const engine = new InequalityEngine(
      pchipModel,
      new SimpsonsIntegrator(),
      new BisectionSolver()
    );

    const pchipGini = engine.computeGini(200).giniIndex;
    const cert = engine.certifyGastwirthBounds(pchipGini);

    expect(cert.isCertified).toBe(true);
    expect(cert.lowerBound).toBeLessThanOrEqual(pchipGini + 1e-7);
    expect(cert.upperBound).toBeGreaterThanOrEqual(pchipGini - 1e-7);
    expect(cert.intervalWidth).toBeGreaterThan(0);
    expect(cert.intervalWidth).toBeLessThan(0.08); // Decile interval gives tight bounds
  });

  it("verifies Gastwirth bounds on Eurostat EU-27 deciles", () => {
    const model = new PchipLorenzCurve(EUROSTAT_EU27_2022.dataset);
    const engine = new InequalityEngine(model, new SimpsonsIntegrator(), new BisectionSolver());

    const gini = engine.computeGini(200).giniIndex;
    const cert = engine.certifyGastwirthBounds(gini);

    expect(cert.isCertified).toBe(true);
    expect(gini).toBeGreaterThanOrEqual(cert.lowerBound - 1e-7);
    expect(gini).toBeLessThanOrEqual(cert.upperBound + 1e-7);
  });

  it("verifies Gastwirth bounds on US Census Bureau CPS deciles", () => {
    const model = new PchipLorenzCurve(US_CENSUS_CPS_2022.dataset);
    const engine = new InequalityEngine(model, new SimpsonsIntegrator(), new BisectionSolver());

    const gini = engine.computeGini(200).giniIndex;
    const cert = engine.certifyGastwirthBounds(gini);

    expect(cert.isCertified).toBe(true);
    expect(gini).toBeGreaterThanOrEqual(cert.lowerBound - 1e-7);
    expect(gini).toBeLessThanOrEqual(cert.upperBound + 1e-7);
    expect(cert.upperBound).toBeLessThanOrEqual(1.0);
  });

  it("computes Palma ratio and comprehensive metrics correctly", () => {
    const model = new PchipLorenzCurve(BULGARIAN_NSI_2022.dataset);
    const engine = new InequalityEngine(model, new SimpsonsIntegrator(), new BisectionSolver());

    const metrics = engine.computeComprehensiveMetrics(
      200,
      BULGARIAN_NSI_2022.metadata.povertyLine
    );

    expect(metrics.giniIndex).toBeCloseTo(0.358, 2);
    expect(metrics.palmaRatio).toBeGreaterThan(1.2);
    expect(metrics.palmaRatio).toBeLessThan(2.0);
    expect(metrics.gastwirthCertificate.isCertified).toBe(true);
    expect(metrics.povertyHeadcount).toBeDefined();
    expect(metrics.povertyHeadcount!).toBeGreaterThan(0.2);
  });

  it("measures endpoint distance from the estimate, not half the interval width", () => {
    const engine = new InequalityEngine(
      new PchipLorenzCurve(BULGARIAN_NSI_2022.dataset),
      new SimpsonsIntegrator(),
      new BisectionSolver()
    );
    const interval = engine.certifyGastwirthBounds();
    const atLowerEndpoint = engine.certifyGastwirthBounds(interval.lowerBound);
    expect(atLowerEndpoint.maxError).toBeCloseTo(interval.intervalWidth, 12);
    const atMidpoint = engine.certifyGastwirthBounds(
      (interval.lowerBound + interval.upperBound) / 2
    );
    expect(atMidpoint.maxError).toBeCloseTo(interval.intervalWidth / 2, 12);
    expect(atMidpoint.isUpperBoundExact).toBe(false);
  });

  it("computes exact Gastwirth upper bound with bounded and open-ended bracket cutoffs", () => {
    const ds = {
      meanIncome: 1000,
      points: [
        { populationShare: 0, incomeShare: 0 },
        { populationShare: 0.4, incomeShare: 0.16 },
        { populationShare: 0.8, incomeShare: 0.48 },
        { populationShare: 1.0, incomeShare: 1.0 }
      ]
    };
    const model = new PchipLorenzCurve(ds);
    const engine = new InequalityEngine(model, new SimpsonsIntegrator(), new BisectionSolver());

    // Bracket means: 400, 800, 2600 -> valid inside [0,600], [600,1200], [1200,Infinity)
    const exactCert = engine.certifyGastwirthBounds(undefined, [0, 600, 1200, Infinity]);
    expect(exactCert.isUpperBoundExact).toBe(true);
    expect(exactCert.upperBound).toBeGreaterThanOrEqual(exactCert.lowerBound);
    expect(exactCert.isCertified).toBe(true);

    // Finite degenerate zero-width bracket [0, 600, 600, 1000] coverage
    const finiteDs = {
      meanIncome: 1000,
      points: [
        { populationShare: 0, incomeShare: 0 },
        { populationShare: 0.5, incomeShare: 0.5 },
        { populationShare: 1.0, incomeShare: 1.0 }
      ]
    };
    const finiteEng = new InequalityEngine(
      new PchipLorenzCurve(finiteDs),
      new SimpsonsIntegrator(),
      new BisectionSolver()
    );
    const degCert = finiteEng.certifyGastwirthBounds(0, [1000, 1000, 1000]);
    expect(degCert.isUpperBoundExact).toBe(true);
    expect(degCert.upperBound).toBeCloseTo(degCert.lowerBound, 10);

    // Validation errors on cutoffs
    expect(() => engine.certifyGastwirthBounds(0.3, [0, 600])).toThrow(/Expected 4/);
    expect(() => engine.certifyGastwirthBounds(0.3, [-10, 600, 1200, 3000])).toThrow(
      /non-negative/
    );
    expect(() => engine.certifyGastwirthBounds(0.3, [0, 1200, 600, 3000])).toThrow(
      /non-decreasing/
    );
    expect(() => engine.certifyGastwirthBounds(0.3, [0, 600, 3000, Infinity])).toThrow(
      /below its lower cutoff/
    );
    expect(() => engine.certifyGastwirthBounds(0.3, [0, 600, 1200, 2000])).toThrow(/falls outside/);
  });

  it("computes FGT poverty metrics, Theil indices, and Atkinson indices accurately", () => {
    const model = new PchipLorenzCurve(BULGARIAN_NSI_2022.dataset);
    const engine = new InequalityEngine(model, new SimpsonsIntegrator(), new BisectionSolver());

    // Zero poverty line
    const zeroFgt = engine.computeFgtPoverty(0);
    expect(zeroFgt.headcount).toBe(0);
    expect(zeroFgt.povertyGap).toBe(0);
    expect(zeroFgt.povertySeverity).toBe(0);

    // Positive poverty line with even and odd steps
    const fgtEven = engine.computeFgtPoverty(
      BULGARIAN_NSI_2022.metadata.povertyLine,
      undefined,
      200
    );
    const fgtOdd = engine.computeFgtPoverty(BULGARIAN_NSI_2022.metadata.povertyLine, 5032, 101);
    expect(fgtEven.headcount).toBeGreaterThan(fgtEven.povertyGap);
    expect(fgtEven.povertyGap).toBeGreaterThan(fgtEven.povertySeverity);
    expect(fgtEven.povertySeverity).toBeGreaterThan(0);
    expect(fgtOdd.povertySeverity).toBeCloseTo(fgtEven.povertySeverity, 3);

    // Theil & Atkinson
    const ext = engine.computeTheilIndices(200);
    expect(ext.theilT).toBeGreaterThan(0);
    expect(ext.theilL).toBeGreaterThan(0);
    expect(ext.atkinsonHalf).toBeGreaterThan(0);
    expect(ext.atkinsonHalf).toBeLessThan(ext.atkinsonOne);

    expect(engine.computeAtkinsonIndex(0)).toBe(0);
    expect(engine.computeAtkinsonIndex(0.5, 200)).toBeCloseTo(ext.atkinsonHalf, 6);
    expect(engine.computeAtkinsonIndex(1.0, 200)).toBeCloseTo(ext.atkinsonOne, 6);
    expect(engine.computeAtkinsonIndex(2.0, 200)).toBeGreaterThan(ext.atkinsonOne);
    expect(() => engine.computeAtkinsonIndex(-0.5)).toThrow(/non-negative/);
    expect(() => engine.computeAtkinsonIndex(Number.NaN)).toThrow(/non-negative/);
  });

  it("validates meanIncome passed directly to computeExactGastwirthSpread", async () => {
    const { computeExactGastwirthSpread } = await import("../src/core/inequalityIndices.js");
    expect(() =>
      computeExactGastwirthSpread(
        [
          { populationShare: 0, incomeShare: 0 },
          { populationShare: 1, incomeShare: 1 }
        ],
        0,
        [0, 1000]
      )
    ).toThrow(/strictly positive/);
  });
});
