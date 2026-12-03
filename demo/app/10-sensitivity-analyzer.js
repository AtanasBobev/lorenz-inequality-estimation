"use strict";
// src/diagnostics/SensitivityAnalyzer.ts
var WID_BENCHMARKS = {
  bulgaria: {
    datasetName: "Bulgarian NSI (2022 HBS Deciles)",
    officialGini: 0.384,
    widTop10: 0.342,
    widTop1: 0.128,
    widTop01: 0.042
  },
  eurostat: {
    datasetName: "Eurostat EU-27 (2022 SILC)",
    officialGini: 0.296,
    widTop10: 0.354,
    widTop1: 0.114,
    widTop01: 0.035
  },
  us_census: {
    datasetName: "US Census Bureau CPS (2022 ASEC)",
    officialGini: 0.488,
    widTop10: 0.458,
    widTop1: 0.191,
    widTop01: 0.075
  }
};
var SensitivityAnalyzer = class {
  static integrator = new SimpsonsIntegrator();
  static rootFinder = new BisectionSolver();
  // Scans Pareto splicing knot p* across [startP, endP] and records Gini, alpha, and curvature jump
  static sweepParetoSplice(dataset, startP = 0.6, endP = 0.95, stepSize = 0.05, bodyModelType = "pchip") {
    const records = [];
    const baseSpline = bodyModelType === "cubicspline" ? new CubicSplineLorenzCurve(dataset) : new PchipLorenzCurve(dataset);
    const stepCount = Math.max(1, Math.round((endP - startP) / stepSize));
    for (let i = 0; i <= stepCount; i++) {
      const pStar = Math.min(endP, Number((startP + i * stepSize).toFixed(4)));
      try {
        const hybrid = new HybridLorenzCurve(dataset, {
          bodyModel: baseSpline,
          splicePoint: pStar
        });
        const engine = new InequalityEngine(hybrid, this.integrator, this.rootFinder);
        const giniResult = engine.computeGini(200);
        const certificate = engine.certifyGastwirthBounds(giniResult.giniIndex);
        const tailAlpha = hybrid.getTailAlpha();
        const top1PercentShare = Math.max(0, Math.min(1, 1 - hybrid.evaluate(0.99)));
        const top01PercentShare = Math.max(0, Math.min(1, 1 - hybrid.evaluate(0.999)));
        const splineCurvature = baseSpline.secondDerivative(pStar);
        const hybridCurvature = hybrid.secondDerivative(Math.min(0.9999, pStar + 1e-5));
        const secondDerivativeJump = Math.abs(hybridCurvature - splineCurvature);
        records.push({
          pStar,
          giniIndex: giniResult.giniIndex,
          tailAlpha,
          top1PercentShare,
          top01PercentShare,
          secondDerivativeJump,
          isCertified: certificate.isCertified
        });
      } catch {
        continue;
      }
    }
    return records;
  }
  // Analyzes poverty headcount sensitivity across varying thresholds
  static computePovertySensitivityTable(model, povertyLines, meanIncome) {
    const engine = new InequalityEngine(model, this.integrator, this.rootFinder);
    return povertyLines.map((line) => engine.computePovertyElasticities(line, meanIncome));
  }
  // Decomposes high-net-worth upper-tail wealth shares
  static decomposeTopWealth(model) {
    const engine = new InequalityEngine(model, this.integrator, this.rootFinder);
    return engine.computeTopIncomeShares();
  }
  // Compares model reconstructed top-income shares against official World Inequality Database (WID) benchmarks
  static compareWithWID(datasetKey, splineModel, hybridModel) {
    const wid = WID_BENCHMARKS[datasetKey];
    if (!wid) {
      throw new Error(`Unknown benchmark dataset key '${datasetKey}'.`);
    }
    const splineShares = this.decomposeTopWealth(splineModel);
    const hybridShares = this.decomposeTopWealth(hybridModel);
    const splineTop10 = splineShares.top10PercentShare;
    const splineTop1 = splineShares.top1PercentShare;
    const hybridTop10 = hybridShares.top10PercentShare;
    const hybridTop1 = hybridShares.top1PercentShare;
    const top1ErrorSpline = Math.abs(splineTop1 - wid.widTop1) / wid.widTop1;
    const top1ErrorHybrid = Math.abs(hybridTop1 - wid.widTop1) / wid.widTop1;
    return {
      datasetName: wid.datasetName,
      splineTop10,
      splineTop1,
      hybridTop10,
      hybridTop1,
      widTop10: wid.widTop10,
      widTop1: wid.widTop1,
      top1ErrorSpline,
      top1ErrorHybrid
    };
  }
};
