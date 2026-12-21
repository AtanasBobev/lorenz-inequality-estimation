import { LorenzModel } from "../core/LorenzModel.js";
import { QuantileDataset } from "../core/types.js";
import { PchipLorenzCurve } from "../interpolation/PchipLorenzCurve.js";

export interface GeneralizedParetoOptions {
  readonly splicePoint?: number;
  readonly bodyModel?: LorenzModel;
  readonly extremeAlpha?: number;
  readonly transitionAlpha?: number;
}

// Generalized Pareto upper-tail Lorenz curve using a convex two-component Pareto mixture
// on (p*, 1] so the effective tail exponent alpha(p) varies smoothly from the splice point
// into the extreme upper tail while preserving monotonicity and convexity.
export class GeneralizedParetoLorenzCurve extends LorenzModel {
  private readonly bodyModel: LorenzModel;
  private readonly splicePoint: number;
  private readonly extremeAlpha: number;
  private readonly transitionAlpha: number;
  private readonly mixWeight: number;
  private readonly lSplice: number;
  private readonly r1: number;
  private readonly r2: number;

  constructor(dataset: QuantileDataset, options: GeneralizedParetoOptions = {}) {
    super(dataset);
    this.bodyModel = options.bodyModel ?? new PchipLorenzCurve(dataset);
    const defaultSplice =
      this.points.length >= 4 ? this.points[this.points.length - 2].populationShare : 0.8;
    const candidateSplice = options.splicePoint ?? defaultSplice;

    if (candidateSplice <= 0 || candidateSplice >= 1) {
      throw new Error(
        `Splice point must be strictly between 0 and 1, received ${candidateSplice}.`
      );
    }

    this.splicePoint = candidateSplice;
    this.lSplice = this.bodyModel.evaluate(candidateSplice);
    const dSplice = this.bodyModel.derivative(candidateSplice);

    const remainingPop = 1 - candidateSplice;
    const remainingIncome = 1 - this.lSplice;
    const baseAlpha = this.estimateBaseAlpha(remainingPop, remainingIncome, dSplice);

    const ext = options.extremeAlpha ?? Math.max(1.15, 0.85 * baseAlpha);
    const trans = options.transitionAlpha ?? Math.max(baseAlpha + 0.25, 1.25 * baseAlpha);

    if (ext <= 1 || trans <= 1) {
      throw new Error(`Pareto exponents must exceed 1, received (${ext}, ${trans}).`);
    }

    this.extremeAlpha = ext;
    this.transitionAlpha = trans;
    this.r1 = 1 - 1 / ext;
    this.r2 = 1 - 1 / trans;

    const rTarget =
      remainingIncome > 0
        ? Math.min(0.99, Math.max(0.01, (remainingPop * dSplice) / remainingIncome))
        : 0.5;

    if (Math.abs(this.r2 - this.r1) < 1e-9) {
      this.mixWeight = 0.5;
    } else {
      this.mixWeight = Math.min(1, Math.max(0, (this.r2 - rTarget) / (this.r2 - this.r1)));
    }
  }

  public evaluate(p: number): number {
    const cp = this.clampPopulation(p);
    if (cp <= 0) return 0;
    if (cp >= 1) return 1;
    if (cp <= this.splicePoint) return this.bodyModel.evaluate(cp);

    const u = (1 - cp) / (1 - this.splicePoint);
    const remShare =
      this.mixWeight * Math.pow(u, this.r1) + (1 - this.mixWeight) * Math.pow(u, this.r2);
    return 1 - (1 - this.lSplice) * remShare;
  }

  public derivative(p: number): number {
    const cp = this.clampPopulation(p);
    if (cp <= 0) return this.bodyModel.derivative(0);
    if (cp <= this.splicePoint) return this.bodyModel.derivative(cp);

    const safeRem = Math.max(1e-12, 1 - cp);
    const u = safeRem / (1 - this.splicePoint);
    const scale = (1 - this.lSplice) / (1 - this.splicePoint);
    return (
      scale *
      (this.mixWeight * this.r1 * Math.pow(u, this.r1 - 1) +
        (1 - this.mixWeight) * this.r2 * Math.pow(u, this.r2 - 1))
    );
  }

  public secondDerivative(p: number): number {
    const cp = this.clampPopulation(p);
    if (cp <= this.splicePoint) return this.bodyModel.secondDerivative(cp);

    const safeRem = Math.max(1e-12, 1 - cp);
    const remP = 1 - this.splicePoint;
    const u = safeRem / remP;
    const scale = (1 - this.lSplice) / (remP * remP);
    return (
      scale *
      (this.mixWeight * this.r1 * (1 - this.r1) * Math.pow(u, this.r1 - 2) +
        (1 - this.mixWeight) * this.r2 * (1 - this.r2) * Math.pow(u, this.r2 - 2))
    );
  }

  // Local inverted-Pareto exponent alpha(p) = b(p) / (b(p) - 1), where b(p) = (1 - L) / ((1 - p) * L')
  public localTailAlpha(p: number): number {
    const cp = Math.min(0.999999, Math.max(1e-6, this.clampPopulation(p)));
    const remIncome = 1 - this.evaluate(cp);
    const denom = (1 - cp) * this.derivative(cp);
    if (denom <= 1e-12 || remIncome <= denom) {
      return Number.POSITIVE_INFINITY;
    }
    const b = remIncome / denom;
    return b / (b - 1);
  }

  public getSplicePoint(): number {
    return this.splicePoint;
  }

  public getExtremeAlpha(): number {
    return this.extremeAlpha;
  }

  public getTransitionAlpha(): number {
    return this.transitionAlpha;
  }

  public getMixWeight(): number {
    return this.mixWeight;
  }

  public analyticalTailArea(): number {
    const remP = 1 - this.splicePoint;
    const remL = 1 - this.lSplice;
    const avgShareFactor = this.mixWeight / (this.r1 + 1) + (1 - this.mixWeight) / (this.r2 + 1);
    return remP * (1 - remL * avgShareFactor);
  }

  public analyticalGini(bodySubintervals: number = 200): number {
    const n = bodySubintervals % 2 === 0 ? bodySubintervals : bodySubintervals + 1;
    const h = this.splicePoint / n;
    let bodySum = this.bodyModel.evaluate(0) + this.bodyModel.evaluate(this.splicePoint);
    for (let i = 1; i < n; i++) {
      bodySum += (i % 2 === 1 ? 4 : 2) * this.bodyModel.evaluate(i * h);
    }
    return 1 - 2 * ((bodySum * h) / 3 + this.analyticalTailArea());
  }

  private estimateBaseAlpha(remP: number, remL: number, dSplice: number): number {
    if (remL <= 0) {
      return 2.0;
    }
    const tailSecant = remL / remP;
    const denom = remL - remP * dSplice;
    if (denom <= 1e-7 || dSplice >= tailSecant) {
      const clampedD = 0.92 * tailSecant;
      return Math.max(1.05, remL / (remL - remP * clampedD));
    }
    return Math.max(1.05, remL / denom);
  }
}
