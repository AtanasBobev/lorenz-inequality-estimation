"use strict";
// src/integration/SimpsonsIntegrator.ts
var SimpsonsIntegrator = class {
  name = "Composite Simpson's Rule";
  integrate(model, lowerLimit = 0, upperLimit = 1, stepCount = 100) {
    if (!Number.isSafeInteger(stepCount) || stepCount < 2) {
      throw new Error(`stepCount must be at least 2, received ${stepCount}.`);
    }
    if (!Number.isFinite(lowerLimit) || !Number.isFinite(upperLimit) || lowerLimit >= upperLimit) {
      throw new Error(
        `Lower bound a (${lowerLimit}) must be strictly less than upper bound b (${upperLimit}).`
      );
    }
    const subintervalCount = stepCount % 2 === 0 ? stepCount : stepCount + 1;
    const stepWidth = (upperLimit - lowerLimit) / subintervalCount;
    let weightedSum = model.evaluate(lowerLimit) + model.evaluate(upperLimit);
    for (let i = 1; i < subintervalCount; i++) {
      const percentile = lowerLimit + i * stepWidth;
      const curveValue = model.evaluate(percentile);
      weightedSum += (i % 2 === 1 ? 4 : 2) * curveValue;
    }
    const areaUnderCurve = weightedSum * stepWidth / 3;
    const giniIndex = 1 - 2 * areaUnderCurve;
    return {
      giniIndex,
      areaUnderCurve,
      methodUsed: this.name
    };
  }
};

// src/interpolation/PchipLorenzCurve.ts
var PchipLorenzCurve = class extends LorenzModel {
  knotSlopes;
  aCoeffs;
  bCoeffs;
  cCoeffs;
  dCoeffs;
  wasConvexityRepaired;
  constructor(dataset, options = {}) {
    super(dataset);
    const shouldEnforceConvexity = options.enforceConvexity ?? true;
    const knotCount = this.points.length;
    const intervalWidths = new Float64Array(knotCount - 1);
    const secantSlopes = new Float64Array(knotCount - 1);
    for (let i = 0; i < knotCount - 1; i++) {
      intervalWidths[i] = this.points[i + 1].populationShare - this.points[i].populationShare;
      secantSlopes[i] = (this.points[i + 1].incomeShare - this.points[i].incomeShare) / intervalWidths[i];
    }
    const slopes = new Float64Array(knotCount);
    for (let i = 1; i < knotCount - 1; i++) {
      if (secantSlopes[i - 1] * secantSlopes[i] <= 0) {
        slopes[i] = 0;
      } else {
        const leftWeight = 2 * intervalWidths[i] + intervalWidths[i - 1];
        const rightWeight = intervalWidths[i] + 2 * intervalWidths[i - 1];
        slopes[i] = (leftWeight + rightWeight) / (leftWeight / secantSlopes[i - 1] + rightWeight / secantSlopes[i]);
      }
    }
    if (knotCount === 2) {
      slopes.fill(secantSlopes[0]);
    } else {
      const endpointSlope = (h0, h1, delta0, delta1) => Math.max(0, Math.min(3 * delta0, ((2 * h0 + h1) * delta0 - h0 * delta1) / (h0 + h1)));
      slopes[0] = endpointSlope(
        intervalWidths[0],
        intervalWidths[1],
        secantSlopes[0],
        secantSlopes[1]
      );
      slopes[knotCount - 1] = endpointSlope(
        intervalWidths[knotCount - 2],
        intervalWidths[knotCount - 3],
        secantSlopes[knotCount - 2],
        secantSlopes[knotCount - 3]
      );
    }
    let repaired = false;
    if (shouldEnforceConvexity) {
      repaired = this.repairConvexity(slopes, secantSlopes, knotCount);
    }
    this.knotSlopes = Array.from(slopes);
    this.wasConvexityRepaired = repaired;
    this.aCoeffs = new Array(knotCount - 1);
    this.bCoeffs = new Array(knotCount - 1);
    this.cCoeffs = new Array(knotCount - 1);
    this.dCoeffs = new Array(knotCount - 1);
    for (let i = 0; i < knotCount - 1; i++) {
      this.aCoeffs[i] = this.points[i].incomeShare;
      this.bCoeffs[i] = slopes[i];
      this.cCoeffs[i] = (3 * secantSlopes[i] - 2 * slopes[i] - slopes[i + 1]) / intervalWidths[i];
      this.dCoeffs[i] = (slopes[i] + slopes[i + 1] - 2 * secantSlopes[i]) / (intervalWidths[i] * intervalWidths[i]);
    }
  }
  repairConvexity(slopes, secantSlopes, knotCount) {
    let anyRepaired = false;
    const maxPasses = 5;
    for (let pass = 0; pass < maxPasses; pass++) {
      let passRepaired = false;
      for (let i = 0; i < knotCount - 1; i++) {
        const secant = secantSlopes[i];
        if (2 * slopes[i] + slopes[i + 1] > 3 * secant && slopes[i] > 0) {
          slopes[i] = Math.max(0, (3 * secant - slopes[i + 1]) / 2);
          passRepaired = true;
        }
        if (slopes[i] + 2 * slopes[i + 1] < 3 * secant) {
          slopes[i + 1] = (3 * secant - slopes[i]) / 2;
          passRepaired = true;
        }
        if (slopes[i] > secant) {
          slopes[i] = secant;
          passRepaired = true;
        }
        if (slopes[i + 1] < secant) {
          slopes[i + 1] = secant;
          passRepaired = true;
        }
      }
      if (passRepaired) {
        anyRepaired = true;
      } else {
        break;
      }
    }
    return anyRepaired;
  }
  evaluate(p) {
    const clampedP = this.clampPopulation(p);
    const bracketIdx = this.findKnotInterval(clampedP);
    const localOffset = clampedP - this.points[bracketIdx].populationShare;
    return this.aCoeffs[bracketIdx] + this.bCoeffs[bracketIdx] * localOffset + this.cCoeffs[bracketIdx] * localOffset * localOffset + this.dCoeffs[bracketIdx] * localOffset * localOffset * localOffset;
  }
  derivative(p) {
    const clampedP = this.clampPopulation(p);
    const bracketIdx = this.findKnotInterval(clampedP);
    const localOffset = clampedP - this.points[bracketIdx].populationShare;
    return this.bCoeffs[bracketIdx] + 2 * this.cCoeffs[bracketIdx] * localOffset + 3 * this.dCoeffs[bracketIdx] * localOffset * localOffset;
  }
  secondDerivative(p) {
    const clampedP = this.clampPopulation(p);
    const bracketIdx = this.findKnotInterval(clampedP);
    const localOffset = clampedP - this.points[bracketIdx].populationShare;
    return 2 * this.cCoeffs[bracketIdx] + 6 * this.dCoeffs[bracketIdx] * localOffset;
  }
  getKnotSlopes() {
    return this.knotSlopes;
  }
  wasRepaired() {
    return this.wasConvexityRepaired;
  }
};

// src/solvers/TridiagonalSolver.ts
var TridiagonalSolver = class {
  solve(system) {
    return this.solveVectors(system.lower, system.diag, system.upper, system.rhs);
  }
  solveVectors(lower, diag, upper, rhs) {
    const systemSize = diag.length;
    if (rhs.length !== systemSize) {
      throw new Error(`RHS length (${rhs.length}) must match diagonal length (${systemSize}).`);
    }
    if (systemSize === 0) {
      return [];
    }
    if (systemSize === 1) {
      if (Math.abs(diag[0]) < 1e-15) {
        throw new Error("Cannot solve 1x1 system with zero diagonal element.");
      }
      return [rhs[0] / diag[0]];
    }
    if (lower.length !== systemSize - 1) {
      throw new Error(`Lower diagonal length (${lower.length}) must be n - 1 (${systemSize - 1}).`);
    }
    if (upper.length !== systemSize - 1) {
      throw new Error(`Upper diagonal length (${upper.length}) must be n - 1 (${systemSize - 1}).`);
    }
    const modifiedSuperDiag = new Float64Array(systemSize - 1);
    const modifiedRhs = new Float64Array(systemSize);
    if (Math.abs(diag[0]) < 1e-15) {
      throw new Error("Zero pivot encountered at row 0.");
    }
    modifiedSuperDiag[0] = upper[0] / diag[0];
    modifiedRhs[0] = rhs[0] / diag[0];
    for (let i = 1; i < systemSize; i++) {
      const pivotDenom = diag[i] - lower[i - 1] * modifiedSuperDiag[i - 1];
      if (Math.abs(pivotDenom) < 1e-15) {
        throw new Error(`Zero pivot encountered at row ${i}.`);
      }
      if (i < systemSize - 1) {
        modifiedSuperDiag[i] = upper[i] / pivotDenom;
      }
      modifiedRhs[i] = (rhs[i] - lower[i - 1] * modifiedRhs[i - 1]) / pivotDenom;
    }
    const solution = new Array(systemSize);
    solution[systemSize - 1] = modifiedRhs[systemSize - 1];
    for (let i = systemSize - 2; i >= 0; i--) {
      solution[i] = modifiedRhs[i] - modifiedSuperDiag[i] * solution[i + 1];
    }
    return solution;
  }
};
