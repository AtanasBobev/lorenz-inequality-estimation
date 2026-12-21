import { LorenzModel } from "../core/LorenzModel.js";
import { QuantileDataset } from "../core/types.js";
import { PchipLorenzCurve } from "../interpolation/PchipLorenzCurve.js";

export interface HybridOptions {
  readonly splicePoint?: number;
  readonly bodyModel?: LorenzModel;
  readonly tailAlpha?: number;
}

export interface SpliceContinuityDiagnostic {
  readonly isC1Continuous: boolean;
  readonly leftDerivative: number;
  readonly rightDerivative: number;
  readonly derivativeJump: number;
  readonly usedFallbackCalibration: boolean;
  readonly isLinearTailLimit: boolean;
  readonly explicitTailAlpha: boolean;
}

// Splice a non-parametric spline body on [0, p*] onto an analytical Pareto power-law tail on (p*, 1]
// Calibrate tail exponent alpha in closed form so both level L(p*) and marginal income L'(p*) match at p*
export class HybridLorenzCurve extends LorenzModel {
  private readonly bodyModel: LorenzModel;
  private readonly splicePoint: number;
  private readonly tailAlpha: number;
  private readonly lSplice: number;
  private readonly dSplice: number;
  private readonly usedFallbackCalibration: boolean;
  private readonly isLinearTailLimit: boolean;
  private readonly explicitTailAlpha: boolean;

  constructor(dataset: QuantileDataset, options: HybridOptions = {}) {
    super(dataset);

    this.bodyModel = options.bodyModel ?? new PchipLorenzCurve(dataset);

    const defaultSplice = this.selectDefaultSplicePoint();
    const candidateSplice = options.splicePoint ?? defaultSplice;

    if (candidateSplice <= 0 || candidateSplice >= 1) {
      throw new Error(
        `Splice point must be strictly between 0 and 1, received ${candidateSplice}.`
      );
    }
    this.splicePoint = candidateSplice;

    this.lSplice = this.bodyModel.evaluate(this.splicePoint);
    this.dSplice = this.bodyModel.derivative(this.splicePoint);

    if (options.tailAlpha !== undefined) {
      if (options.tailAlpha <= 1) {
        throw new Error(
          `Tail alpha must be strictly greater than 1, received ${options.tailAlpha}.`
        );
      }
      this.tailAlpha = options.tailAlpha;
      this.explicitTailAlpha = true;
      this.usedFallbackCalibration = false;
      this.isLinearTailLimit = false;
    } else {
      this.explicitTailAlpha = false;
      const remainingPop = 1 - this.splicePoint;
      const remainingIncome = 1 - this.lSplice;
      if (Math.abs(remainingIncome - remainingPop) <= 1e-12 && Math.abs(this.dSplice - 1) <= 1e-9) {
        this.isLinearTailLimit = true;
        this.usedFallbackCalibration = false;
        this.tailAlpha = Number.POSITIVE_INFINITY;
      } else {
        this.isLinearTailLimit = false;
        const calibrated = this.computeAnalyticalAlpha(
          this.splicePoint,
          this.lSplice,
          this.dSplice
        );
        this.tailAlpha = calibrated.alpha;
        this.usedFallbackCalibration = calibrated.usedFallback;
      }
    }
  }

  public evaluate(p: number): number {
    const clampedP = this.clampPopulation(p);
    if (clampedP <= 0) return 0;
    if (clampedP >= 1) return 1;

    if (clampedP <= this.splicePoint) {
      return this.bodyModel.evaluate(clampedP);
    }

    if (this.isLinearTailLimit) {
      return clampedP;
    }

    const tailRatio = (1 - clampedP) / (1 - this.splicePoint);
    const tailExponent = 1 - 1 / this.tailAlpha;
    return 1 - (1 - this.lSplice) * Math.pow(tailRatio, tailExponent);
  }

  public derivative(p: number): number {
    const clampedP = this.clampPopulation(p);
    if (clampedP <= 0) {
      return this.bodyModel.derivative(0);
    }

    if (clampedP <= this.splicePoint) {
      return this.bodyModel.derivative(clampedP);
    }

    if (this.isLinearTailLimit) {
      return 1;
    }

    const safeRemainingPop = Math.max(1e-12, 1 - clampedP);
    const tailRatio = safeRemainingPop / (1 - this.splicePoint);
    const scaleFactor = ((1 - this.lSplice) / (1 - this.splicePoint)) * (1 - 1 / this.tailAlpha);
    return scaleFactor * Math.pow(tailRatio, -1 / this.tailAlpha);
  }

  public secondDerivative(p: number): number {
    const clampedP = this.clampPopulation(p);
    if (clampedP <= this.splicePoint) {
      return this.bodyModel.secondDerivative(clampedP);
    }

    if (this.isLinearTailLimit) {
      return 0;
    }

    const tailWidthSquared = Math.pow(1 - this.splicePoint, 2);
    const scaleFactor =
      ((1 - this.lSplice) / tailWidthSquared) *
      ((this.tailAlpha - 1) / (this.tailAlpha * this.tailAlpha));

    const safeRemainingPop = Math.max(1e-12, 1 - clampedP);
    const tailRatio = safeRemainingPop / (1 - this.splicePoint);
    return scaleFactor * Math.pow(tailRatio, -(this.tailAlpha + 1) / this.tailAlpha);
  }

  public getSplicePoint(): number {
    return this.splicePoint;
  }

  public getTailAlpha(): number {
    return this.tailAlpha;
  }

  public getBodyModel(): LorenzModel {
    return this.bodyModel;
  }

  public getContinuityDiagnostic(): SpliceContinuityDiagnostic {
    const leftDerivative = this.dSplice;
    const rightDerivative = this.isLinearTailLimit
      ? 1
      : ((1 - this.lSplice) / (1 - this.splicePoint)) * (1 - 1 / this.tailAlpha);
    const derivativeJump = Math.abs(rightDerivative - leftDerivative);

    return {
      isC1Continuous: derivativeJump <= 1e-6,
      leftDerivative,
      rightDerivative,
      derivativeJump,
      usedFallbackCalibration: this.usedFallbackCalibration,
      isLinearTailLimit: this.isLinearTailLimit,
      explicitTailAlpha: this.explicitTailAlpha
    };
  }

  public analyticalTailArea(): number {
    if (this.isLinearTailLimit) {
      return 0.5 * (1 - this.splicePoint * this.splicePoint);
    }
    const remainingPop = 1 - this.splicePoint;
    const remainingIncome = 1 - this.lSplice;
    const paretoAreaFactor = (this.tailAlpha * remainingIncome) / (2 * this.tailAlpha - 1);
    return remainingPop * (1 - paretoAreaFactor);
  }

  public analyticalTotalArea(bodySubintervals: number = 200): number {
    const subintervalCount = bodySubintervals % 2 === 0 ? bodySubintervals : bodySubintervals + 1;
    const stepWidth = this.splicePoint / subintervalCount;

    let bodySum = this.bodyModel.evaluate(0) + this.bodyModel.evaluate(this.splicePoint);
    for (let i = 1; i < subintervalCount; i++) {
      const percentile = i * stepWidth;
      bodySum += (i % 2 === 1 ? 4 : 2) * this.bodyModel.evaluate(percentile);
    }
    const bodyArea = (bodySum * stepWidth) / 3;

    return bodyArea + this.analyticalTailArea();
  }

  public analyticalGini(bodySubintervals: number = 200): number {
    const totalArea = this.analyticalTotalArea(bodySubintervals);
    return 1 - 2 * totalArea;
  }

  private selectDefaultSplicePoint(): number {
    const knotCount = this.points.length;
    if (knotCount >= 4) {
      return this.points[knotCount - 2].populationShare;
    }
    return 0.8;
  }

  // Solve (1 - L*) / (1 - p*) * (1 - 1/alpha) = L'(p*) for alpha, clamping if L'(p*) >= secant slope
  private computeAnalyticalAlpha(
    pStar: number,
    lStar: number,
    dStar: number
  ): { alpha: number; usedFallback: boolean } {
    const remainingPop = 1 - pStar;
    const remainingIncome = 1 - lStar;

    if (remainingIncome <= 0) {
      return { alpha: 2.0, usedFallback: true };
    }

    const tailSecantSlope = remainingIncome / remainingPop;
    const alphaDenominator = remainingIncome - remainingPop * dStar;

    if (alphaDenominator <= 1e-7 || dStar >= tailSecantSlope) {
      const clampedDerivative = 0.92 * tailSecantSlope;
      const safeDenominator = remainingIncome - remainingPop * clampedDerivative;
      return { alpha: Math.max(1.05, remainingIncome / safeDenominator), usedFallback: true };
    }

    const calibratedAlpha = remainingIncome / alphaDenominator;
    return {
      alpha: Math.max(1.05, calibratedAlpha),
      usedFallback: calibratedAlpha < 1.05
    };
  }
}
