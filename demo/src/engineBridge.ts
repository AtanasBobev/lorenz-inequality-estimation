import {
  LorenzModel,
  CubicSplineLorenzCurve,
  PchipLorenzCurve,
  HybridLorenzCurve,
  GeneralizedParetoLorenzCurve,
  SimpsonsIntegrator,
  NewtonRaphsonSolver,
  InequalityEngine,
  InequalityMetrics,
  ModelSelectionEvaluator,
  ModelEvaluationRecord,
  KnotOptimizationResult,
  LeaveOneOutCVRecord
} from "../../src/index.js";
import { AppState } from "./types.js";

export interface EvaluationResult {
  metrics: InequalityMetrics;
  model: LorenzModel;
}

export interface ModelSelectionResult {
  comparison: ModelEvaluationRecord[];
  knotOptimization: KnotOptimizationResult;
  crossValidation: LeaveOneOutCVRecord[];
}

export function evaluateInequality(state: AppState): EvaluationResult {
  let baseSpline: LorenzModel;
  let model: LorenzModel;

  if (state.modelType === "cubicspline") {
    baseSpline = new CubicSplineLorenzCurve(state.dataset);
    model = baseSpline;
  } else {
    baseSpline = new PchipLorenzCurve(state.dataset);
    if (state.modelType === "hybrid") {
      model = new HybridLorenzCurve(state.dataset, {
        bodyModel: baseSpline,
        splicePoint: state.splicingThreshold
      });
    } else if (state.modelType === "gpc") {
      model = new GeneralizedParetoLorenzCurve(state.dataset, {
        bodyModel: baseSpline,
        splicePoint: state.splicingThreshold
      });
    } else {
      model = baseSpline;
    }
  }

  const integrator = new SimpsonsIntegrator();
  const solver = new NewtonRaphsonSolver();
  const engine = new InequalityEngine(model, integrator, solver);

  const metrics = engine.computeComprehensiveMetrics(200, state.povertyLine);

  return { metrics, model };
}

export function evaluateModelSelection(state: AppState): ModelSelectionResult {
  const pchip = new PchipLorenzCurve(state.dataset);
  const cubic = new CubicSplineLorenzCurve(state.dataset);
  const hybrid = new HybridLorenzCurve(state.dataset, {
    bodyModel: pchip,
    splicePoint: state.splicingThreshold
  });
  const gpc = new GeneralizedParetoLorenzCurve(state.dataset, {
    bodyModel: pchip,
    splicePoint: state.splicingThreshold
  });

  const candidates = [
    {
      name: `Hybrid Pareto (p* = ${state.splicingThreshold.toFixed(2)})`,
      model: hybrid,
      parameterCount: 3
    },
    {
      name: `Generalized Pareto (p* = ${state.splicingThreshold.toFixed(2)})`,
      model: gpc,
      parameterCount: 4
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

  const comparison = ModelSelectionEvaluator.compareModels(state.dataset, candidates);
  const knotOptimization = ModelSelectionEvaluator.findOptimalKnot(state.dataset, {
    candidateKnots: [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95],
    curvatureWeight: 2.0,
    bodyModelType: "pchip"
  });

  const crossValidation =
    state.dataset.points.length >= 4
      ? ModelSelectionEvaluator.crossValidateModels(state.dataset, [
          {
            name: "Hybrid Pareto",
            build: (ds) =>
              new HybridLorenzCurve(ds, {
                splicePoint: Math.min(0.95, state.splicingThreshold)
              })
          },
          {
            name: "Generalized Pareto",
            build: (ds) =>
              new GeneralizedParetoLorenzCurve(ds, {
                splicePoint: Math.min(0.95, state.splicingThreshold)
              })
          },
          { name: "Monotone PCHIP", build: (ds) => new PchipLorenzCurve(ds) },
          { name: "Natural Cubic", build: (ds) => new CubicSplineLorenzCurve(ds) }
        ])
      : [];

  return { comparison, knotOptimization, crossValidation };
}
