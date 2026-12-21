"use strict";
// src/core/LorenzModel.ts
var LorenzModel = class {
  dataset;
  points;
  constructor(dataset) {
    this.validateDataset(dataset);
    this.points = Object.freeze(dataset.points.map((point) => Object.freeze({ ...point })));
    this.dataset = Object.freeze({ meanIncome: dataset.meanIncome, points: this.points });
  }
  quantileIncome(p) {
    const clampedP = this.clampPopulation(p);
    return this.dataset.meanIncome * this.derivative(clampedP);
  }
  topShare(topFraction) {
    if (topFraction <= 0 || topFraction >= 1) {
      throw new Error(`Top fraction must be in (0, 1), received ${topFraction}.`);
    }
    return 1 - this.evaluate(1 - topFraction);
  }
  isMonotonic(sampleCount = 200, tolerance = 1e-8) {
    const stepSize = 1 / sampleCount;
    for (let i = 0; i <= sampleCount; i++) {
      const percentile = i * stepSize;
      if (this.derivative(percentile) < -tolerance) {
        return false;
      }
    }
    return true;
  }
  isConvex(sampleCount = 200, tolerance = 1e-8) {
    const stepSize = 1 / sampleCount;
    for (let i = 0; i <= sampleCount; i++) {
      const percentile = i * stepSize;
      if (this.secondDerivative(percentile) < -tolerance) {
        return false;
      }
    }
    return true;
  }
  findConvexityViolations(sampleCount = 200, tolerance = 1e-8) {
    const violations = [];
    const stepSize = 1 / sampleCount;
    for (let i = 0; i <= sampleCount; i++) {
      const percentile = i * stepSize;
      if (this.secondDerivative(percentile) < -tolerance) {
        violations.push(percentile);
      }
    }
    return violations;
  }
  clampPopulation(p) {
    if (!Number.isFinite(p)) {
      throw new Error(`Population share must be finite, received ${p}.`);
    }
    if (p < 0) return 0;
    if (p > 1) return 1;
    return p;
  }
  // Binary search for the knot bracket [p_i, p_{i+1}) containing p
  findKnotInterval(p) {
    const knotCount = this.points.length;
    if (p <= this.points[0].populationShare) {
      return 0;
    }
    if (p >= this.points[knotCount - 1].populationShare) {
      return knotCount - 2;
    }
    let lowerIdx = 0;
    let upperIdx = knotCount - 2;
    while (lowerIdx < upperIdx) {
      const midIdx = Math.floor((lowerIdx + upperIdx) / 2);
      if (p < this.points[midIdx].populationShare) {
        upperIdx = midIdx - 1;
      } else if (p >= this.points[midIdx + 1].populationShare) {
        lowerIdx = midIdx + 1;
      } else {
        return midIdx;
      }
    }
    return lowerIdx;
  }
  getDataset() {
    return this.dataset;
  }
  // Ensure knots are anchored at (0,0) and (1,1) with strictly increasing p and non-decreasing L
  // TODO: Allow negative L(p) coordinates in the lower tail so we can fit net wealth datasets with household debt
  validateDataset(dataset) {
    if (!dataset.points || dataset.points.length < 2) {
      throw new Error("Quantile dataset must contain at least 2 points.");
    }
    if (!Number.isFinite(dataset.meanIncome) || dataset.meanIncome <= 0) {
      throw new Error(`Mean income must be positive, received ${dataset.meanIncome}.`);
    }
    for (const knot of dataset.points) {
      if (!Number.isFinite(knot.populationShare) || !Number.isFinite(knot.incomeShare) || knot.populationShare < 0 || knot.populationShare > 1 || knot.incomeShare < 0 || knot.incomeShare > 1) {
        throw new Error("Quantile coordinates must be finite numbers in [0, 1].");
      }
      if (knot.incomeShare > knot.populationShare + 1e-9) {
        throw new Error("Income shares must not exceed population shares (L(p) <= p).");
      }
    }
    const firstKnot = dataset.points[0];
    const lastKnot = dataset.points[dataset.points.length - 1];
    if (Math.abs(firstKnot.populationShare) > 1e-9 || Math.abs(firstKnot.incomeShare) > 1e-9) {
      throw new Error(
        `First knot must start at (0, 0), received (${firstKnot.populationShare}, ${firstKnot.incomeShare}).`
      );
    }
    if (Math.abs(lastKnot.populationShare - 1) > 1e-9 || Math.abs(lastKnot.incomeShare - 1) > 1e-9) {
      throw new Error(
        `Last knot must end at (1, 1), received (${lastKnot.populationShare}, ${lastKnot.incomeShare}).`
      );
    }
    for (let i = 1; i < dataset.points.length; i++) {
      const prevKnot = dataset.points[i - 1];
      const currKnot = dataset.points[i];
      if (currKnot.populationShare <= prevKnot.populationShare) {
        throw new Error(
          `Population shares must be strictly increasing: knot ${i} (${currKnot.populationShare}) <= knot ${i - 1} (${prevKnot.populationShare}).`
        );
      }
      if (currKnot.incomeShare < prevKnot.incomeShare) {
        throw new Error(
          `Income shares must be non-decreasing: knot ${i} (${currKnot.incomeShare}) < knot ${i - 1} (${prevKnot.incomeShare}).`
        );
      }
    }
  }
};
