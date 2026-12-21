import { LorenzModel } from "./LorenzModel.js";
import { ExtendedInequalityIndices, FgtPovertyMetrics, QuantilePoint } from "./types.js";

// Exact Gastwirth (1972) upper-bound spread given bracket income cutoffs [a_0, a_1, ..., a_k].
// An open-ended top bracket may be represented with Infinity as the last cutoff.
export function computeExactGastwirthSpread(
  points: readonly QuantilePoint[],
  meanIncome: number,
  bracketCutoffs: readonly number[]
): number {
  if (bracketCutoffs.length !== points.length) {
    throw new Error(
      `Expected ${points.length} bracket cutoffs, received ${bracketCutoffs.length}.`
    );
  }
  if (!Number.isFinite(meanIncome) || meanIncome <= 0) {
    throw new Error(`Mean income must be strictly positive, received ${meanIncome}.`);
  }

  for (let i = 0; i < bracketCutoffs.length; i++) {
    const val = bracketCutoffs[i];
    if (Number.isNaN(val) || val < 0) {
      throw new Error(`Bracket cutoff ${i} must be a non-negative number, received ${val}.`);
    }
    if (i > 0 && val < bracketCutoffs[i - 1]) {
      throw new Error(`Bracket cutoffs must be non-decreasing at index ${i}.`);
    }
  }

  let spread = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dp = points[i + 1].populationShare - points[i].populationShare;
    const dl = points[i + 1].incomeShare - points[i].incomeShare;
    const secantSlope = dl / dp;
    const alpha = bracketCutoffs[i] / meanIncome;
    const rawUpper = bracketCutoffs[i + 1];

    if (!Number.isFinite(rawUpper)) {
      if (secantSlope < alpha - 1e-6) {
        throw new Error(`Bracket ${i + 1} mean is below its lower cutoff ${bracketCutoffs[i]}.`);
      }
      spread += dp * dp * Math.max(0, secantSlope - alpha);
      continue;
    }

    const beta = rawUpper / meanIncome;
    if (secantSlope < alpha - 1e-6 || secantSlope > beta + 1e-6) {
      throw new Error(`Bracket ${i + 1} mean falls outside [${bracketCutoffs[i]}, ${rawUpper}].`);
    }

    if (beta > alpha) {
      const clampedS = Math.min(beta, Math.max(alpha, secantSlope));
      spread += (dp * dp * (clampedS - alpha) * (beta - clampedS)) / (beta - alpha);
    }
  }

  return spread;
}

// Compute Foster-Greer-Thorbecke poverty headcount (FGT_0), gap (FGT_1), and severity (FGT_2)
export function computeFgtMetrics(
  model: LorenzModel,
  headcount: number,
  povertyLine: number,
  meanIncome: number,
  stepCount: number = 200
): FgtPovertyMetrics {
  if (headcount <= 0 || povertyLine <= 0) {
    return {
      headcount: 0,
      povertyGap: 0,
      povertySeverity: 0,
      povertyLine,
      meanIncome
    };
  }

  const povertyGap = Math.max(
    0,
    headcount - (meanIncome / povertyLine) * model.evaluate(headcount)
  );
  const evenSteps = stepCount % 2 === 0 ? stepCount : stepCount + 1;
  const h = headcount / evenSteps;

  const integrand = (p: number): number => {
    const gap = Math.max(0, 1 - (meanIncome * model.derivative(p)) / povertyLine);
    return gap * gap;
  };

  let sum = integrand(0) + integrand(headcount);
  for (let i = 1; i < evenSteps; i++) {
    sum += (i % 2 === 1 ? 4 : 2) * integrand(i * h);
  }
  const povertySeverity = Math.max(0, (sum * h) / 3);

  return {
    headcount,
    povertyGap,
    povertySeverity,
    povertyLine,
    meanIncome
  };
}

// Compute Atkinson inequality index A(epsilon) for any epsilon >= 0 via composite midpoint rule
export function computeAtkinson(
  model: LorenzModel,
  epsilon: number,
  stepCount: number = 200
): number {
  if (!Number.isFinite(epsilon) || epsilon < 0) {
    throw new Error(`Atkinson aversion parameter must be non-negative, received ${epsilon}.`);
  }
  if (epsilon === 0) {
    return 0;
  }

  const invN = 1 / stepCount;
  if (Math.abs(epsilon - 1) < 1e-12) {
    let logSum = 0;
    for (let i = 0; i < stepCount; i++) {
      const y = Math.max(1e-12, model.derivative((i + 0.5) * invN));
      logSum += Math.log(y);
    }
    return Math.max(0, Math.min(1, 1 - Math.exp(logSum * invN)));
  }

  const exponent = 1 - epsilon;
  let powerSum = 0;
  for (let i = 0; i < stepCount; i++) {
    const y = Math.max(1e-12, model.derivative((i + 0.5) * invN));
    powerSum += Math.pow(y, exponent);
  }
  const edeRatio = Math.pow(powerSum * invN, 1 / exponent);
  return Math.max(0, Math.min(1, 1 - edeRatio));
}

// Compute Theil T (GE1), Theil L / MLD (GE0), Atkinson A(0.5), and Atkinson A(1.0)
export function computeTheilAndAtkinson(
  model: LorenzModel,
  stepCount: number = 200
): ExtendedInequalityIndices {
  const invN = 1 / stepCount;
  let theilT = 0;
  let theilL = 0;
  let sqrtSum = 0;

  for (let i = 0; i < stepCount; i++) {
    const y = Math.max(1e-12, model.derivative((i + 0.5) * invN));
    const logY = Math.log(y);
    theilT += y * logY;
    theilL += -logY;
    sqrtSum += Math.sqrt(y);
  }

  theilT = Math.max(0, theilT * invN);
  theilL = Math.max(0, theilL * invN);
  const avgSqrt = sqrtSum * invN;
  const atkinsonHalf = Math.max(0, Math.min(1, 1 - avgSqrt * avgSqrt));
  const atkinsonOne = Math.max(0, Math.min(1, 1 - Math.exp(-theilL)));

  return { theilT, theilL, atkinsonHalf, atkinsonOne };
}
