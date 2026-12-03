"use strict";
// src/simulation/DagumDistribution.ts
var DagumDistribution = class {
  name;
  a;
  p0;
  theoreticalGini;
  constructor(a = 3.5, p0 = 0.7) {
    if (a <= 1) {
      throw new Error(`Parameter a must be strictly greater than 1, received ${a}.`);
    }
    this.a = a;
    this.p0 = p0;
    this.name = `Dagum (a = ${a}, p0 = ${p0})`;
    const numerator = Math.exp(logGamma(p0) + logGamma(2 * p0 + 1 / a));
    const denominator = Math.exp(logGamma(p0 + 1 / a) + logGamma(2 * p0));
    this.theoreticalGini = numerator / denominator - 1;
  }
  evaluateLorenz(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    const u = Math.pow(p, 1 / this.p0);
    return regularizedIncompleteBeta(this.p0 + 1 / this.a, 1 - 1 / this.a, u);
  }
  sampleQuantiles(bracketCount, meanIncome = 5e4) {
    if (bracketCount < 2) {
      throw new Error(`Subinterval count k must be at least 2, received ${bracketCount}.`);
    }
    const points = [{ populationShare: 0, incomeShare: 0 }];
    for (let i = 1; i < bracketCount; i++) {
      const percentile = i / bracketCount;
      points.push({ populationShare: percentile, incomeShare: this.evaluateLorenz(percentile) });
    }
    points.push({ populationShare: 1, incomeShare: 1 });
    return {
      meanIncome,
      points
    };
  }
};

// src/solvers/NewtonRaphsonSolver.ts
var NewtonRaphsonSolver = class {
  name = "Newton-Raphson";
  solve(fn, dfn, initialGuess, lowerBound = -Infinity, upperBound = Infinity, tolerance = 1e-8, maxIterations = 100) {
    let currentX = initialGuess;
    for (let iter = 1; iter <= maxIterations; iter++) {
      const fVal = fn(currentX);
      const derivativeVal = dfn(currentX);
      if (Math.abs(fVal) <= tolerance) {
        return {
          root: currentX,
          populationPercentile: currentX,
          iterations: iter,
          converged: true,
          finalError: Math.abs(fVal)
        };
      }
      if (Math.abs(derivativeVal) < 1e-15) {
        if (Number.isFinite(lowerBound) && Number.isFinite(upperBound)) {
          currentX = (lowerBound + upperBound) / 2;
          continue;
        }
        throw new Error(`Derivative too close to zero at x = ${currentX} (df = ${derivativeVal}).`);
      }
      const newtonStep = fVal / derivativeVal;
      let nextX = currentX - newtonStep;
      if (nextX < lowerBound || nextX > upperBound) {
        nextX = Math.max(lowerBound, Math.min(upperBound, currentX - 0.5 * newtonStep));
      }
      if (Math.abs(nextX - currentX) <= tolerance && Math.abs(fn(nextX)) <= tolerance) {
        return {
          root: nextX,
          populationPercentile: nextX,
          iterations: iter,
          converged: true,
          finalError: Math.abs(fn(nextX))
        };
      }
      currentX = nextX;
    }
    return {
      root: currentX,
      populationPercentile: currentX,
      iterations: maxIterations,
      converged: false,
      finalError: Math.abs(fn(currentX))
    };
  }
  findRoot(model, targetIncomeShare, lowerBound = 0, upperBound = 1, tolerance = 1e-8, maxIterations = 100) {
    const initialGuess = (lowerBound + upperBound) / 2;
    return this.solve(
      (p) => model.evaluate(p) - targetIncomeShare,
      (p) => model.derivative(p),
      initialGuess,
      lowerBound,
      upperBound,
      tolerance,
      maxIterations
    );
  }
};

// src/solvers/BisectionSolver.ts
var BisectionSolver = class {
  name = "Bisection Method";
  solve(fn, lowerBound, upperBound, tolerance = 1e-8, maxIterations = 100) {
    let leftBound = lowerBound;
    let rightBound = upperBound;
    let fLeft = fn(leftBound);
    const fRight = fn(rightBound);
    if (Math.abs(fLeft) <= tolerance) {
      return {
        root: leftBound,
        populationPercentile: leftBound,
        iterations: 0,
        converged: true,
        finalError: Math.abs(fLeft)
      };
    }
    if (Math.abs(fRight) <= tolerance) {
      return {
        root: rightBound,
        populationPercentile: rightBound,
        iterations: 0,
        converged: true,
        finalError: Math.abs(fRight)
      };
    }
    if (fLeft * fRight > 0) {
      throw new Error(
        `Root is not bracketed: f(${leftBound})=${fLeft} and f(${rightBound})=${fRight} have the same sign.`
      );
    }
    let midpoint = leftBound;
    let fMid = fLeft;
    for (let iter = 1; iter <= maxIterations; iter++) {
      midpoint = leftBound + (rightBound - leftBound) / 2;
      fMid = fn(midpoint);
      const halfInterval = (rightBound - leftBound) / 2;
      if (Math.abs(fMid) <= tolerance || halfInterval <= tolerance) {
        return {
          root: midpoint,
          populationPercentile: midpoint,
          iterations: iter,
          converged: true,
          finalError: Math.abs(fMid)
        };
      }
      if (fLeft * fMid < 0) {
        rightBound = midpoint;
      } else {
        leftBound = midpoint;
        fLeft = fMid;
      }
    }
    return {
      root: midpoint,
      populationPercentile: midpoint,
      iterations: maxIterations,
      converged: false,
      finalError: Math.abs(fMid)
    };
  }
  findRoot(model, targetIncomeShare, lowerBound = 0, upperBound = 1, tolerance = 1e-8, maxIterations = 100) {
    return this.solve(
      (p) => model.evaluate(p) - targetIncomeShare,
      lowerBound,
      upperBound,
      tolerance,
      maxIterations
    );
  }
};
