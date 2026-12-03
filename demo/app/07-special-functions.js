"use strict";
// src/simulation/specialFunctions.ts
function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * absX);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return sign * y;
}
function standardNormalCdf(x) {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}
function inverseNormalCdf(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [
    -39.69683028665376,
    220.9460984245205,
    -275.9285104469687,
    138.357751867269,
    -30.66479806614716,
    2.506628277459239
  ];
  const b = [
    -54.47609879822406,
    161.5858368580409,
    -155.6989798598866,
    66.80131188771972,
    -13.28068155288572
  ];
  const c = [
    -0.007784894002430293,
    -0.3223964580411365,
    -2.400758277161838,
    -2.549732539343734,
    4.374664141464968,
    2.938163982698783
  ];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q;
  let r;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -((((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1));
  }
}
function logGamma(z) {
  if (z <= 0) {
    throw new Error(`Gamma function undefined for non-positive numbers (received ${z}).`);
  }
  const p = [
    0.9999999999998099,
    676.5203681218851,
    -1259.139216722403,
    771.3234287776531,
    -176.6150291621406,
    12.50734327868691,
    -0.138571095836526,
    9984369578019572e-21,
    1505632735149312e-22
  ];
  const g = 7;
  if (z < 0.5) {
    return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const x = z - 1;
  let aSum = p[0];
  for (let i = 1; i < p.length; i++) {
    aSum += p[i] / (x + i);
  }
  const t = x + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(aSum);
}
function clampTinyDenominator(value, minMagnitude = 1e-30) {
  return Math.abs(value) < minMagnitude ? minMagnitude : value;
}
function betacf(a, b, x) {
  const maxIterations = 200;
  const convergenceTol = 1e-12;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let cFactor = 1;
  let dFactor = 1 / clampTinyDenominator(1 - qab * x / qap);
  let fractionValue = dFactor;
  for (let m = 1; m <= maxIterations; m++) {
    const twoM = 2 * m;
    const evenCoeff = m * (b - m) * x / ((qam + twoM) * (a + twoM));
    dFactor = 1 / clampTinyDenominator(1 + evenCoeff * dFactor);
    cFactor = clampTinyDenominator(1 + evenCoeff / cFactor);
    fractionValue *= dFactor * cFactor;
    const oddCoeff = -((a + m) * (qab + m) * x) / ((a + twoM) * (qap + twoM));
    dFactor = 1 / clampTinyDenominator(1 + oddCoeff * dFactor);
    cFactor = clampTinyDenominator(1 + oddCoeff / cFactor);
    const stepDelta = dFactor * cFactor;
    fractionValue *= stepDelta;
    if (Math.abs(stepDelta - 1) < convergenceTol) {
      break;
    }
  }
  return fractionValue;
}
function regularizedIncompleteBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x > (a + 1) / (a + b + 2)) {
    return 1 - regularizedIncompleteBeta(b, a, 1 - x);
  }
  const lbeta = logGamma(a) + logGamma(b) - logGamma(a + b);
  const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - lbeta) / a;
  return Math.min(1, Math.max(0, front * betacf(a, b, x)));
}

// src/simulation/LogNormalDistribution.ts
var LogNormalDistribution = class {
  name;
  sigma;
  mu;
  theoreticalGini;
  constructor(sigma = 0.8, mu = 10) {
    if (sigma <= 0) {
      throw new Error(`Scale parameter sigma must be positive, received ${sigma}.`);
    }
    this.sigma = sigma;
    this.mu = mu;
    this.name = `Log-Normal (sigma = ${sigma}, mu = ${mu})`;
    this.theoreticalGini = erf(sigma / 2);
  }
  evaluateLorenz(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    const inv = inverseNormalCdf(p);
    return standardNormalCdf(inv - this.sigma);
  }
  sampleQuantiles(k, meanIncome = 5e4) {
    if (k < 2) {
      throw new Error(`Subinterval count k must be at least 2, received ${k}.`);
    }
    const points = [{ populationShare: 0, incomeShare: 0 }];
    for (let i = 1; i < k; i++) {
      const p = i / k;
      const l = this.evaluateLorenz(p);
      points.push({ populationShare: p, incomeShare: l });
    }
    points.push({ populationShare: 1, incomeShare: 1 });
    return {
      meanIncome,
      points
    };
  }
};

// src/simulation/SinghMaddalaDistribution.ts
var SinghMaddalaDistribution = class {
  name;
  a;
  q;
  theoreticalGini;
  constructor(a = 2.8, q = 1.7) {
    if (a * q <= 1) {
      throw new Error(`Product a * q must be strictly greater than 1, received ${a * q}.`);
    }
    this.a = a;
    this.q = q;
    this.name = `Singh-Maddala (a = ${a}, q = ${q})`;
    const numerator = Math.exp(logGamma(q) + logGamma(2 * q - 1 / a));
    const denominator = Math.exp(logGamma(q - 1 / a) + logGamma(2 * q));
    this.theoreticalGini = 1 - numerator / denominator;
  }
  evaluateLorenz(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    const u = 1 - Math.pow(1 - p, 1 / this.q);
    return regularizedIncompleteBeta(1 + 1 / this.a, this.q - 1 / this.a, u);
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
