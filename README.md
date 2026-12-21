# Inequality Research

![Inequality Research](assets/demo_screenshot.png)

![Inequality Research Lorenz and marginal income charts](assets/demo_calculator.png)

Senior Project at American University in Bulgaria, Department of Computer Science

Client-side TypeScript library and browser dashboard for reconstructing continuous Lorenz curves from grouped census tables (such as 5 quintiles or 10 deciles) and computing inequality metrics including the Gini index, Palma ratio, Sen social welfare, poverty headcount, and Gastwirth bounds.

The numerical algorithms (Thomas tridiagonal solver, Fritsch-Carlson PCHIP splines, convexity repair loop, closed-form Pareto tail splicing, Simpson 1/3 integration, and bracketed root finders) are written in TypeScript with no external dependencies.

## What It Does

- Fits a shape-preserving PCHIP spline across the interior brackets so the curve stays monotone ($L'(p) \ge 0$) and passes through every input knot.
- Applies a bounded, best-effort slope-projection loop for convexity ($L''(p) \ge 0$). It cannot guarantee convexity for arbitrary input knots, especially when adjacent observed secants decrease.
- Splices a Pareto Type I upper tail (or a two-component Generalized Pareto mixture with varying $\alpha(p)$) at $p^_$, matching $L(p^_)$ and, when calibration is admissible and unclamped, $L'(p^*)$ in closed form. Fallback calibration or an explicit exponent can break derivative continuity.
- Computes the exact chord lower bound $G_L$ for admissible convex Lorenz curves and either the exact Gastwirth (1972) upper bound (when bracket cutoffs are supplied) or a secant-approximated upper endpoint $\hat{G}_U$. Membership in $[G_L, \hat{G}_U]$ checks the reconstructed estimate, not external ground truth or a statistical confidence interval.
- Computes additional policy measures including FGT poverty gap ($FGT_1$) and severity ($FGT_2$), Theil $T$ / $L$, Atkinson $A(\varepsilon)$, and leave-one-knot-out cross-validation (LOOCV) alongside in-sample AICc.
- Runs entirely in the browser (`demo/app/bundle.js` and `demo/app/bundle.css`) or Node.js (ES2022) with zero runtime packages. Includes 22 loadable modern and historical country surveys (Bulgaria, EU-27, Slovakia, Slovenia, Norway, France, Japan, United Kingdom, Germany, Russia, India, Nigeria, Indonesia, China, Mexico, United States, Brazil, South Africa, plus historical 1981 to 1993 surveys) alongside synthetic benchmarks. Latency depends on hardware, runtime, dataset and pipeline; rerun `npm run benchmark` for the current revision rather than treating the paper's measurements as current guarantees.

## Requirements

- Node.js v20+
- npm

## Setup

```bash
npm install
```

## Common Commands

Run the test suite (Vitest):

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Compile the library to `dist/` and check types:

```bash
npm run build
npm run typecheck
```

Bundle the browser demo (`demo/app/bundle.js`):

```bash
npm run build:demo
```

The build regenerates the tracked `demo/app/bundle.js` bundle and updates its script tag in `demo/index.html`.
Preview the workspace with a static server from the repository root, for example:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/demo/`. Inputs are processed locally; no analytics,
external fonts, or data-upload services are used.

Run the 10,000-iteration latency and empirical benchmarks:

```bash
npm run benchmark
```

## Project Layout

```
src/
├── core/
│   ├── LorenzModel.ts         # Abstract base class for Lorenz curve models
│   ├── inequalityIndices.ts   # Exact Gastwirth spread, FGT, Theil, and Atkinson helpers
│   ├── InequalityEngine.ts    # Facade for Gini, Palma, Sen welfare, FGT, Theil/Atkinson, bounds
│   ├── NumericalIntegrator.ts # Quadrature interface
│   ├── RootFinder.ts          # Root-finding interface
│   └── types.ts               # Shared domain types and result records
├── interpolation/
│   ├── PchipLorenzCurve.ts       # PCHIP Hermite spline with convexity repair
│   └── CubicSplineLorenzCurve.ts # Classical C^2 cubic spline via Thomas algorithm
├── tail/
│   ├── HybridLorenzCurve.ts            # C^1 Pareto tail splicing and closed-form alpha solver
│   ├── GeneralizedParetoLorenzCurve.ts # Two-component Pareto mixture with varying alpha(p)
│   └── ParetoLorenzCurve.ts            # Standalone Type I Pareto Lorenz curve
├── integration/
│   ├── SimpsonsIntegrator.ts    # Composite Simpson 1/3 rule
│   └── TrapezoidalIntegrator.ts # Composite trapezoidal rule
├── solvers/
│   ├── TridiagonalSolver.ts   # O(N) Thomas algorithm
│   ├── NewtonRaphsonSolver.ts # Safeguarded 1D Newton-Raphson solver
│   └── BisectionSolver.ts     # Bracketing bisection fallback
├── data/
│   ├── censusDatasets.ts        # Built-in NSI 2022, Eurostat EU-27, and US CPS datasets
│   ├── internationalDatasets.ts # 19 World Bank PIP modern and historical country datasets
│   └── DatasetParser.ts         # CSV/TSV/JSON, income-bracket, and World Bank parsers
├── simulation/
│   ├── SyntheticDistribution.ts     # Interface for ground-truth distributions
│   ├── LogNormalDistribution.ts     # Log-Normal distribution
│   ├── SinghMaddalaDistribution.ts  # Singh-Maddala (Burr XII) distribution
│   ├── DagumDistribution.ts         # Dagum (Burr III) distribution
│   ├── syntheticDistributions.ts    # Distribution registry
│   └── specialFunctions.ts          # Lanczos log-Gamma, erf, and incomplete Beta
├── regression/
│   ├── KakwaniPodderCurve.ts        # Parametric Kakwani-Podder (1976) baseline
│   └── ConsumptionRegressor.ts      # OLS consumption regression
└── diagnostics/
    ├── SensitivityAnalyzer.ts       # Poverty elasticities, Pareto sweeps, and WID checks
    ├── DownsamplingStressTester.ts  # Coarsening tests from deciles down to tertiles
    └── ModelSelectionEvaluator.ts   # AIC, AICc, BIC, Akaike weights, and p* search
demo/
├── index.html                 # Single-pane explainer webpage and interactive calculator
├── style.css                  # Main stylesheet entry point (bundled to demo/app/bundle.css)
├── styles/                    # Modular CSS (layout, forms, tables, charts)
└── src/                       # Browser TypeScript controllers, SVG diagrams, and Canvas charts
benchmarks/
├── runBenchmarks.ts           # Benchmark entry point
├── latencyBenchmarks.ts       # 10,000-iteration timing suite
└── empiricalBenchmarks.ts     # Cross-country WIID and census accuracy checks
```

## Adding a Custom Synthetic Distribution

New ground-truth distributions can be added under `src/simulation/` without changing the spline, tail, or integration code.

### 1. Implement `SyntheticDistribution`

Create a class implementing [`SyntheticDistribution`](src/simulation/SyntheticDistribution.ts):

```ts
import { QuantileDataset, QuantilePoint } from "../core/types.js";
import { SyntheticDistribution } from "./SyntheticDistribution.js";

export class CustomPowerDistribution implements SyntheticDistribution {
  public readonly name = "Custom Power Distribution";
  public readonly theoreticalGini: number;

  constructor(private readonly shape: number) {
    if (shape <= 1) {
      throw new Error(`Shape parameter must be > 1, received ${shape}.`);
    }
    this.theoreticalGini = 1 / (2 * shape - 1);
  }

  public evaluateLorenz(p: number): number {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    return 1 - Math.pow(1 - p, 1 - 1 / this.shape);
  }

  public sampleQuantiles(k: number, meanIncome: number = 25000): QuantileDataset {
    const points: QuantilePoint[] = [];
    for (let i = 0; i <= k; i++) {
      const p = i / k;
      points.push({ populationShare: p, incomeShare: this.evaluateLorenz(p) });
    }
    return { meanIncome, points };
  }
}
```

Export the new class from `src/simulation/index.ts` to make it available at the package root.

### 2. Run Error and Bounds Checks

```ts
import {
  HybridLorenzCurve,
  InequalityEngine,
  SimpsonsIntegrator,
  NewtonRaphsonSolver,
  ModelSelectionEvaluator
} from "./src/index.js";

const dist = new CustomPowerDistribution(2.2);
const dataset = dist.sampleQuantiles(10, 30000);

const hybrid = new HybridLorenzCurve(dataset);
const engine = new InequalityEngine(hybrid, new SimpsonsIntegrator(), new NewtonRaphsonSolver());

const metrics = engine.computeComprehensiveMetrics(200, 12000);
const absError = Math.abs(metrics.giniIndex - dist.theoreticalGini);
const optimal = ModelSelectionEvaluator.findOptimalKnot(dataset);

console.log({
  theoreticalGini: dist.theoreticalGini,
  estimatedGini: metrics.giniIndex,
  absError,
  enclosedInBounds: metrics.gastwirthCertificate.isCertified,
  optimalSplice: optimal.optimalKnot
});
```

### 3. Verify Before Committing

Add tests under `tests/` covering the `(0, 0)` and `(1, 1)` anchors, convexity, and Gini convergence as `k` grows, then run:

```bash
npm run format:check
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npm run build:demo
```

## Conference-readiness review

The implementation broadly follows the paper in
[`docs/Senior_Project_Cumulative_Draft.docx`](docs/Senior_Project_Cumulative_Draft.docx):
PCHIP reconstruction, bounded slope repair, analytical Pareto calibration, numerical
integration, poverty inversion and an approximate enclosure diagnostic. Its strengths
are the dependency-free numerical core, small explicit interfaces, synthetic ground-truth
distributions and executable empirical benchmarks. These do not establish every
mathematical claim made in the paper.

### Defects corrected in this revision

| Area                         | Defect and correction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input contract               | The core accepted `NaN`, infinite means and invalid share coordinates. It now rejects non-finite, out-of-range and above-diagonal coordinates, and snapshots/freezes the dataset so caller mutation cannot invalidate cached coefficients.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| PCHIP                        | Two-anchor data could bend away from equality. Two-point interpolation is now linear; nonuniform brackets use interval-weighted harmonic tangents and one-sided endpoint estimates.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Quadrature                   | Infinite step counts could fail to terminate, and fractional/`NaN` counts could produce invalid results. Both integrators now require safe integer counts and finite limits.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Model diagnostics            | All-infinite AICc comparisons yielded `NaN` weights; a search could report a default knot with an infinite score. These cases now fail explicitly. Evidence ratios are now relative to the best candidate, not inverse normalized weights.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Interval reporting           | Half the interval width was reported as the maximum error of an arbitrary estimate. `maxError` now measures the greatest distance from the estimate to an approximate endpoint; it is still not a guaranteed error against ground truth.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Browser state                | Invalid/blank inputs left old metrics visible; edits retained official/synthetic benchmark comparisons; repeated insertion produced duplicate knots; repair could reverse crowded population shares. Results are now cleared, edited data loses benchmark attribution, insertion uses the actual final bracket, and repair deduplicates observations.                                                                                                                                                                                                                                                                                                      |
| Interpretation and design    | The chart incorrectly shaded the region between equality and grouped chords as a Gastwirth envelope. It now draws only the observed chords. The workspace uses a single-pane monochrome editorial layout (white background, black ink, Times New Roman), nine inline SVG explainer diagrams computed directly from `src/`, bundled CSS/JS with cache-busting hashes, accessible labels, and explicit methodological caveats.                                                                                                                                                                                                                               |
| Parser and fuzzing hardening | `DatasetParser` now rejects `null`/non-object JSON array entries, non-finite `p`/`L` coordinates, and non-positive/non-finite `meanIncome`. Browser file ingestion enforces a 2 MB size limit with World Bank and income-bracket fallbacks; `autoRepairQuantiles` guarantees a valid 3-knot curve even after deleting all interior rows; `recompute()` surfaces solver errors inline; charts clamp invalid values so axes are never overwritten. Automated browser UI and fuzz regression tests now run in `tests/demoUi.test.ts`, alongside an adversarial live browser fuzzing pass with zero console errors, zero XSS, and zero `NaN`/`Infinity` leaks. |
| Certificates and Node 24 CI  | Added exact segment-end `PchipLorenzCurve.getConvexityCertificate()`, `HybridLorenzCurve.getContinuityDiagnostic()`, and the exact equality linear-tail limit (`analyticalGini() = 0` on equality data), with plain-English inline notices in the calculator when a fallback join or non-convex slope occurs. Upgraded GitHub Actions CI (`20.x`, `22.x`, `24.x`) and Pages deploy (`build` -> `deploy`) to Node 24-native action majors (`checkout@v7`, `setup-node@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`).                                                                                                            |

### Remaining priorities before submission

| Priority                             | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                    | Recommended action                                                                                                                                                                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High — continuity is conditional     | `HybridLorenzCurve.computeAnalyticalAlpha` substitutes a slope at or above the final secant and clamps alpha to at least 1.05. On equality data `(0,0), (0.5,0.5), (1,1)` with `p*=0.8`, the hybrid has alpha 12.5, left derivative 1 and right derivative approximately 0.92; its analytical Gini is approximately 0.001667 instead of 0.                                                                                  | Handle the linear-tail limit explicitly and reject/report inadmissible joins instead of claiming unconditional C¹ matching. An explicitly supplied `tailAlpha` also needs a continuity diagnostic.                                                                                              |
| High — repair is not a guarantee     | `PchipLorenzCurve.repairConvexity` stops after five passes without checking a final certificate. For knots `(0,0), (0.2,0), (0.5,0.35), (0.8,0.4), (1,1)`, repair leaves negative curvature. A convex interpolant cannot pass through decreasing observed secants.                                                                                                                                                          | Report exact segment-end curvature checks; reject nonconvex data or explicitly offer a constrained fit that changes observations. Do not apply monotone-income poverty inversion as a guaranteed method to nonconvex reconstructions.                                                           |
| High — bounds are approximate        | `InequalityEngine.certifyGastwirthBounds` uses `1.5 * finalSecant` as a terminal slope proxy. `isCertified` only tests the estimate against that approximate interval, which need not contain an unbounded-tail distribution's true Gini.                                                                                                                                                                                   | Keep the current approximation labeled as such; either implement a justified sharp upper bound or soften the paper's “all Gini values validated” claim. Do not call this a confidence interval.                                                                                                 |
| High — empirical provenance          | `censusDatasets.ts` embeds values and agency descriptions but not source-table identifiers, retrieval dates, transformation scripts, income-unit conventions or equivalization mappings. The US poverty threshold is for a four-person family while its mean is household income. Eurostat's reference Gini 0.296 is below the embedded table's chord lower bound 0.3214; the paper itself notes comparability limitations. | Archive exact source tables, document conversions and aggregation, and align income concepts/populations before treating agency differences as estimation error. Current labels are references, not verified ground truth.                                                                      |
| Medium — model selection assumptions | `demo/src/engineBridge.ts` assigns two parameters to PCHIP/cubic and three to the hybrid. `ModelSelectionEvaluator` scores interpolated training knots, includes fixed anchors and floors RSS at `1e-14`; these choices make apparent support largely depend on assumed complexity and the floor.                                                                                                                           | Define effective degrees of freedom and compare held-out knots or synthetic truth. Until then, treat AICc weights and auto-selection as exploratory heuristics, not probabilities of model correctness.                                                                                         |
| Medium — reproducibility and tooling | The existing lockfile audit reports 21 development-dependency advisories (5 critical, 1 high, 15 moderate); no runtime dependencies are shipped. The coverage configuration covers `src/`, not browser controllers, so “100% coverage” is not full-application coverage. The paper's test counts, screenshot, bundle description and timings describe an earlier revision.                                                  | Upgrade the development toolchain in a dedicated compatibility change, add persistent browser workflow tests, archive benchmark outputs with commit/runtime/hardware details, and refresh manuscript tables/screenshots after numerical changes. Coverage does not prove numerical correctness. |

The manuscript and authorship declaration are not edited here. Review them before
submission to reflect the current implementation, remaining limitations and any
assistance used in preparing the software.

## Academic Context

Built for the COS 4091 Senior Diploma Thesis at the American University in Bulgaria (AUBG), Department of Computer Science.

- Author: Atanas Bobev (ID: 200239539)
- Supervisor: Dr. Narasimha Rao Vajjhala, Chair, Department of Computer Science
