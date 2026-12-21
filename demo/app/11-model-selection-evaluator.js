"use strict";
// src/diagnostics/ModelSelectionEvaluator.ts
var ModelSelectionEvaluator = class {
  static EPSILON_RSS = 1e-14;
  // Gaussian log-likelihood: ln(L) = -0.5*n*ln(2*pi) - 0.5*n*ln(RSS/n) - 0.5*n
  static computeLogLikelihood(sampleSize, rss) {
    if (sampleSize <= 0) {
      throw new Error("Sample size must be strictly positive.");
    }
    const clampedRss = Math.max(rss, this.EPSILON_RSS);
    return -0.5 * sampleSize * Math.log(2 * Math.PI) - 0.5 * sampleSize * Math.log(clampedRss / sampleSize) - 0.5 * sampleSize;
  }
  // Standard Akaike Information Criterion: AIC = 2*k - 2*ln(L)
  static computeAIC(sampleSize, rss, paramCount) {
    const logLikelihood = this.computeLogLikelihood(sampleSize, rss);
    return 2 * paramCount - 2 * logLikelihood;
  }
  // Hurvich-Tsai small-sample correction: AICc = AIC + 2*k*(k+1) / (n - k - 1)
  static computeAICc(sampleSize, rss, paramCount) {
    const aic = this.computeAIC(sampleSize, rss, paramCount);
    const degreesOfFreedom = sampleSize - paramCount - 1;
    if (degreesOfFreedom <= 0) {
      return Number.POSITIVE_INFINITY;
    }
    return aic + 2 * paramCount * (paramCount + 1) / degreesOfFreedom;
  }
  // Schwarz Bayesian Information Criterion: BIC = k*ln(n) - 2*ln(L)
  static computeBIC(sampleSize, rss, paramCount) {
    const logLikelihood = this.computeLogLikelihood(sampleSize, rss);
    return paramCount * Math.log(sampleSize) - 2 * logLikelihood;
  }
  // Compute residual fit metrics and information criteria for one fitted Lorenz model
  static evaluateModel(dataset, model, parameterCount, modelName = "LorenzModel") {
    const points = dataset.points;
    const sampleSize = points.length;
    if (sampleSize === 0) {
      throw new Error("Dataset contains no quantile points.");
    }
    let rss = 0;
    let absoluteErrorSum = 0;
    let meanObserved = 0;
    for (const knot of points) {
      meanObserved += knot.incomeShare;
    }
    meanObserved /= sampleSize;
    let totalSumSquares = 0;
    for (const knot of points) {
      const percentile = knot.populationShare;
      const actualShare = knot.incomeShare;
      const predictedShare = model.evaluate(percentile);
      const residual = actualShare - predictedShare;
      rss += residual * residual;
      absoluteErrorSum += Math.abs(residual);
      totalSumSquares += (actualShare - meanObserved) * (actualShare - meanObserved);
    }
    const mse = rss / sampleSize;
    const rmse = Math.sqrt(mse);
    const mae = absoluteErrorSum / sampleSize;
    const rSquared = totalSumSquares > 0 ? Math.max(0, 1 - rss / totalSumSquares) : 1;
    const logLikelihood = this.computeLogLikelihood(sampleSize, rss);
    const aic = this.computeAIC(sampleSize, rss, parameterCount);
    const aicc = this.computeAICc(sampleSize, rss, parameterCount);
    const bic = this.computeBIC(sampleSize, rss, parameterCount);
    return {
      modelName,
      parameterCount,
      sampleSize,
      rss,
      mse,
      rmse,
      mae,
      rSquared,
      logLikelihood,
      aic,
      aicc,
      bic,
      deltaAic: 0,
      akaikeWeight: 1,
      evidenceRatio: 1
    };
  }
  // Ranks candidate models by AICc and computes Akaike weights and evidence ratios
  static compareModels(dataset, candidates) {
    if (candidates.length === 0) {
      return [];
    }
    const evaluatedRecords = candidates.map(
      (spec) => this.evaluateModel(dataset, spec.model, spec.parameterCount, spec.name)
    );
    let minAicc = Number.POSITIVE_INFINITY;
    for (const record of evaluatedRecords) {
      if (record.aicc < minAicc) {
        minAicc = record.aicc;
      }
    }
    if (!Number.isFinite(minAicc)) {
      throw new Error("Insufficient quantile points for AICc comparison.");
    }
    const relativeLikelihoods = [];
    let sumLikelihoods = 0;
    for (const record of evaluatedRecords) {
      const deltaAicc = record.aicc - minAicc;
      const relLikelihood = Math.exp(-0.5 * deltaAicc);
      relativeLikelihoods.push(relLikelihood);
      sumLikelihoods += relLikelihood;
    }
    const rankedResults = evaluatedRecords.map((record, idx) => {
      const deltaAic = record.aicc - minAicc;
      const akaikeWeight = relativeLikelihoods[idx] / sumLikelihoods;
      const evidenceRatio = akaikeWeight > 0 ? 1 / relativeLikelihoods[idx] : Number.POSITIVE_INFINITY;
      return {
        ...record,
        deltaAic,
        akaikeWeight,
        evidenceRatio
      };
    });
    return rankedResults.sort((a, b) => a.deltaAic - b.deltaAic);
  }
  // Searches candidate splicing knots p* for the best trade-off between AICc fit and curvature jump
  static findOptimalKnot(dataset, options = {}) {
    const candidateKnots = options.candidateKnots ?? [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95];
    const curvatureWeight = options.curvatureWeight ?? 2;
    const bodyModelType = options.bodyModelType ?? "pchip";
    const baseSpline = bodyModelType === "cubicspline" ? new CubicSplineLorenzCurve(dataset) : new PchipLorenzCurve(dataset);
    const records = [];
    let bestKnot = candidateKnots[0];
    let bestAlpha = 2;
    let minScore = Number.POSITIVE_INFINITY;
    const sampleSize = dataset.points.length;
    const hybridParamCount = 2;
    for (const pStar of candidateKnots) {
      try {
        const hybrid = new HybridLorenzCurve(dataset, {
          bodyModel: baseSpline,
          splicePoint: pStar
        });
        const alpha = hybrid.getTailAlpha();
        const isAdmissible = alpha > 1 && alpha < 12;
        let rss = 0;
        for (const knot of dataset.points) {
          const residual = knot.incomeShare - hybrid.evaluate(knot.populationShare);
          rss += residual * residual;
        }
        const aic = this.computeAIC(sampleSize, rss, hybridParamCount);
        const aicc = this.computeAICc(sampleSize, rss, hybridParamCount);
        const bic = this.computeBIC(sampleSize, rss, hybridParamCount);
        const splineCurvature = baseSpline.secondDerivative(pStar);
        const hybridCurvature = hybrid.secondDerivative(Math.min(0.9999, pStar + 1e-5));
        const curvatureJump = Math.abs(hybridCurvature - splineCurvature);
        let alphaPenalty = 0;
        if (alpha > 5) {
          alphaPenalty = 5 * (alpha - 5);
        } else if (alpha < 1.1) {
          alphaPenalty = 20 * (1.1 - alpha);
        }
        const penalizedScore = aicc + curvatureWeight * Math.log(1 + curvatureJump) + alphaPenalty;
        const record = {
          pStar,
          tailAlpha: alpha,
          curvatureJump,
          rss,
          aic,
          aicc,
          bic,
          penalizedScore,
          isAdmissible
        };
        records.push(record);
        if (isAdmissible && penalizedScore < minScore) {
          minScore = penalizedScore;
          bestKnot = pStar;
          bestAlpha = alpha;
        }
      } catch {
        continue;
      }
    }
    if (!Number.isFinite(minScore)) {
      throw new Error("No admissible splicing knot found across candidate set.");
    }
    return {
      optimalKnot: bestKnot,
      minScore,
      optimalAlpha: bestAlpha,
      records
    };
  }
};
