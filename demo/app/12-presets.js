"use strict";
// demo/src/presets.ts
function loadPreset(key) {
  switch (key) {
    case "bg_nsi_2022":
      return {
        dataset: {
          meanIncome: BULGARIAN_NSI_2022.dataset.meanIncome,
          points: BULGARIAN_NSI_2022.dataset.points.map((pt) => ({ ...pt }))
        },
        poverty: BULGARIAN_NSI_2022.metadata.povertyLine,
        // 3092 EUR
        currency: "EUR",
        benchmarkGini: BULGARIAN_NSI_2022.metadata.officialGini,
        benchmarkLabel: "NSI 2022 HBS Microdata",
        benchmarkType: "empirical"
      };
    case "bg_nsi_quintiles":
      return {
        dataset: {
          meanIncome: BULGARIAN_NSI_QUINTILES_2022.dataset.meanIncome,
          points: BULGARIAN_NSI_QUINTILES_2022.dataset.points.map((pt) => ({ ...pt }))
        },
        poverty: BULGARIAN_NSI_QUINTILES_2022.metadata.povertyLine,
        // 3092 EUR
        currency: "EUR",
        benchmarkGini: BULGARIAN_NSI_QUINTILES_2022.metadata.officialGini,
        benchmarkLabel: "NSI 2022 Summary Deciles",
        benchmarkType: "empirical"
      };
    case "eurostat_2022":
      return {
        dataset: {
          meanIncome: EUROSTAT_EU27_2022.dataset.meanIncome,
          points: EUROSTAT_EU27_2022.dataset.points.map((pt) => ({ ...pt }))
        },
        poverty: EUROSTAT_EU27_2022.metadata.povertyLine,
        // 12300 EUR
        currency: "EUR",
        benchmarkGini: EUROSTAT_EU27_2022.metadata.officialGini,
        benchmarkLabel: "Eurostat EU-SILC (EU-27)",
        benchmarkType: "empirical"
      };
    case "us_census_2022":
      return {
        dataset: {
          meanIncome: US_CENSUS_CPS_2022.dataset.meanIncome,
          points: US_CENSUS_CPS_2022.dataset.points.map((pt) => ({ ...pt }))
        },
        poverty: US_CENSUS_CPS_2022.metadata.povertyLine,
        // $29,678 USD (4-person threshold)
        currency: US_CENSUS_CPS_2022.metadata.currency,
        benchmarkGini: US_CENSUS_CPS_2022.metadata.officialGini,
        benchmarkLabel: "US Census Bureau CPS ASEC",
        benchmarkType: "empirical"
      };
    case "syn_lognormal": {
      const syn = new LogNormalDistribution(0.7);
      return {
        dataset: syn.sampleQuantiles(10, 25e3),
        poverty: 12e3,
        currency: "EUR",
        benchmarkGini: syn.theoreticalGini,
        benchmarkLabel: "Exact Closed-Form (erf(\u03C3/2))",
        benchmarkType: "synthetic"
      };
    }
    case "syn_singh_maddala": {
      const syn = new SinghMaddalaDistribution(2.8, 1.7);
      return {
        dataset: syn.sampleQuantiles(10, 24e3),
        poverty: 11500,
        currency: "EUR",
        benchmarkGini: syn.theoreticalGini,
        benchmarkLabel: "Exact Analytical (Beta/Gamma)",
        benchmarkType: "synthetic"
      };
    }
    case "syn_dagum": {
      const syn = new DagumDistribution(3.5, 0.7);
      return {
        dataset: syn.sampleQuantiles(10, 26e3),
        poverty: 12500,
        currency: "EUR",
        benchmarkGini: syn.theoreticalGini,
        benchmarkLabel: "Exact Analytical (Beta/Gamma)",
        benchmarkType: "synthetic"
      };
    }
    default:
      return {
        dataset: {
          meanIncome: BULGARIAN_NSI_2022.dataset.meanIncome,
          points: BULGARIAN_NSI_2022.dataset.points.map((pt) => ({ ...pt }))
        },
        poverty: BULGARIAN_NSI_2022.metadata.povertyLine,
        currency: "EUR",
        benchmarkGini: BULGARIAN_NSI_2022.metadata.officialGini,
        benchmarkLabel: "Bulgarian NSI 2022",
        benchmarkType: "empirical"
      };
  }
}

// demo/src/engineBridge.ts
function evaluateInequality(state2) {
  let baseSpline;
  let model;
  if (state2.modelType === "cubicspline") {
    baseSpline = new CubicSplineLorenzCurve(state2.dataset);
    model = baseSpline;
  } else {
    baseSpline = new PchipLorenzCurve(state2.dataset);
    if (state2.modelType === "hybrid") {
      model = new HybridLorenzCurve(state2.dataset, {
        bodyModel: baseSpline,
        splicePoint: state2.splicingThreshold
      });
    } else {
      model = baseSpline;
    }
  }
  const integrator = new SimpsonsIntegrator();
  const solver = new NewtonRaphsonSolver();
  const engine = new InequalityEngine(model, integrator, solver);
  const metrics = engine.computeComprehensiveMetrics(200, state2.povertyLine);
  return { metrics, model };
}
function evaluateModelSelection(state2) {
  const pchip = new PchipLorenzCurve(state2.dataset);
  const cubic = new CubicSplineLorenzCurve(state2.dataset);
  const hybrid = new HybridLorenzCurve(state2.dataset, {
    bodyModel: pchip,
    splicePoint: state2.splicingThreshold
  });
  const candidates = [
    {
      name: `Proposed Hybrid (p* = ${state2.splicingThreshold.toFixed(2)})`,
      model: hybrid,
      parameterCount: 3
    },
    {
      name: "Monotone PCHIP Spline",
      model: pchip,
      parameterCount: 2
    },
    {
      name: "Natural Cubic Spline",
      model: cubic,
      parameterCount: 2
    }
  ];
  const comparison = ModelSelectionEvaluator.compareModels(state2.dataset, candidates);
  const knotOptimization = ModelSelectionEvaluator.findOptimalKnot(state2.dataset, {
    candidateKnots: [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95],
    curvatureWeight: 2,
    bodyModelType: "pchip"
  });
  return { comparison, knotOptimization };
}
