import {
  HybridLorenzCurve,
  GeneralizedParetoLorenzCurve,
  InequalityMetrics
} from "../../src/index.js";
import { AppState } from "./types.js";

function classifyGini(gini: number): string {
  if (gini < 0.28) {
    return "low inequality, similar to Nordic and Central European countries";
  }
  if (gini < 0.36) {
    return "moderate inequality, typical of many European economies and Japan";
  }
  if (gini < 0.45) {
    return "moderately high inequality, where income gaps between top and bottom earners are clearly noticeable";
  }
  if (gini < 0.55) {
    return "high inequality, with a large share of total income concentrated among wealthier households";
  }
  return "very high inequality, among the widest income gaps recorded internationally";
}

function appendItem(list: HTMLUListElement, heading: string, body: string): void {
  const li = document.createElement("li");
  const strong = document.createElement("strong");
  strong.textContent = `${heading}: `;
  li.appendChild(strong);
  li.appendChild(document.createTextNode(body));
  list.appendChild(li);
}

export function clearInterpretation(container: HTMLElement | null, message?: string): void {
  if (!container) return;
  const p = document.createElement("p");
  p.className = "interpretation-empty";
  p.textContent =
    message ??
    "Enter a valid table of income shares and positive income values to see a plain-English reading of the results.";
  container.replaceChildren(p);
}

export function renderInterpretation(
  container: HTMLElement | null,
  state: AppState,
  metrics: InequalityMetrics
): void {
  if (!container) return;

  const gini = metrics.giniIndex;
  const giniPts = (gini * 100).toFixed(1);
  const giniText = gini.toFixed(3);
  const currency = state.currency;
  const list = document.createElement("ul");
  list.className = "interpretation-list";

  const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const intro = document.createElement("p");
  intro.className = "interpretation-summary";
  const basisClause = state.incomeConceptLabel
    ? `Measured on ${lowerFirst(state.incomeConceptLabel)}, this points to ${classifyGini(gini)}.`
    : `This points to ${classifyGini(gini)}.`;
  intro.textContent = `With the current dataset and curve settings, the estimated Gini index is ${giniText}, or ${giniPts} on a 0 to 100 scale. ${basisClause}`;

  let gapBody = isFinite(metrics.palmaRatio)
    ? `The Palma ratio is ${metrics.palmaRatio.toFixed(2)}, meaning the richest 10% together receive about ${metrics.palmaRatio.toFixed(2)} times as much income as the poorest 40% combined.`
    : "The bottom 40% share is zero, so the Palma ratio cannot be expressed as a finite multiple.";

  if (state.benchmarkGini !== null) {
    const diff = gini - state.benchmarkGini;
    const absDiff = Math.abs(diff);
    const direction = absDiff < 0.0005 ? "matches" : diff > 0 ? "sits above" : "sits below";
    const refKind =
      state.benchmarkType === "synthetic" ? "exact theoretical Gini" : "official published Gini";
    gapBody +=
      direction === "matches"
        ? ` This closely matches the ${refKind} of ${state.benchmarkGini.toFixed(3)}.`
        : ` This ${direction} the ${refKind} (${state.benchmarkGini.toFixed(3)}) by ${absDiff.toFixed(3)} points, which is normal when working from grouped brackets instead of individual households.`;
  }
  appendItem(list, "Overall income gap", gapBody);

  const meanInc = state.dataset.meanIncome;
  const povPct = (state.currentHeadcount * 100).toFixed(1);
  const ratioPct = meanInc > 0 ? Math.round((state.povertyLine / meanInc) * 100) : 0;
  let povBody = `At a poverty line of ${Math.round(state.povertyLine).toLocaleString()} ${currency} (about ${ratioPct}% of the ${Math.round(meanInc).toLocaleString()} ${currency} average income), roughly ${povPct}% of the population is estimated to fall below that line.`;
  if (metrics.fgtPoverty && metrics.fgtPoverty.headcount > 0) {
    povBody += ` The average income shortfall across the whole population is ${(metrics.fgtPoverty.povertyGap * 100).toFixed(1)}% of the poverty line (FGT₁).`;
  }
  if (metrics.povertyElasticities && metrics.povertyElasticities.elasticityZ > 0) {
    povBody += ` Around this threshold, raising the poverty line by 1% would lift the estimated poverty rate by roughly ${metrics.povertyElasticities.elasticityZ.toFixed(2)}%.`;
  }
  appendItem(list, "Poverty estimate", povBody);

  if (metrics.topIncomeShares) {
    const top10 = (metrics.topIncomeShares.top10PercentShare * 100).toFixed(1);
    const top1 = (metrics.topIncomeShares.top1PercentShare * 100).toFixed(2);
    const top01 = (metrics.topIncomeShares.top01PercentShare * 100).toFixed(2);
    let topBody = `The curve estimates that the richest 10% hold about ${top10}% of all income, the top 1% hold ${top1}%, and the top 0.1% hold ${top01}%.`;
    if (state.modelType === "hybrid" && state.currentModel instanceof HybridLorenzCurve) {
      const alpha = state.currentModel.getTailAlpha();
      const tailTone =
        alpha < 2.2
          ? "a heavy top-earner tail where income stays very concentrated among the wealthiest"
          : alpha < 3.5
            ? "a moderately heavy top-earner tail"
            : "a lighter top-earner tail that tapers off more quickly";
      topBody += ` The fitted Pareto exponent is α = ${alpha.toFixed(2)}, suggesting ${tailTone}.`;
    } else if (
      state.modelType === "gpc" &&
      state.currentModel instanceof GeneralizedParetoLorenzCurve
    ) {
      const startAlpha = state.currentModel.localTailAlpha(state.splicingThreshold);
      const extAlpha = state.currentModel.getExtremeAlpha();
      topBody += ` The generalized Pareto tail shifts smoothly from α = ${startAlpha.toFixed(2)} near p* = ${state.splicingThreshold.toFixed(2)} toward α = ${extAlpha.toFixed(2)} at the very top.`;
    } else {
      topBody +=
        " Because no Pareto tail is attached in this method, the top 1% and 0.1% figures come purely from extending the smooth spline and should be read cautiously.";
    }
    appendItem(list, "Top earners", topBody);
  }

  const lb = state.currentGastwirth.lowerBound.toFixed(3);
  const ub = state.currentGastwirth.upperBound.toFixed(3);
  const checkBody = state.currentGastwirth.isCertified
    ? `The estimate lies inside the [${lb}, ${ub}] range implied by the table. That confirms the curve agrees with your entered group shares, though the true real-world Gini between those groups can still differ slightly.`
    : `The estimate falls outside the [${lb}, ${ub}] range implied by the table. Consider switching to the Hybrid or PCHIP method, or checking whether any entered group share looks out of order.`;
  appendItem(list, "Consistency check", checkBody);

  container.replaceChildren(intro, list);
}
