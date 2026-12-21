import {
  BULGARIAN_NSI_2022,
  BULGARIAN_NSI_QUINTILES_2022,
  BULGARIA_PR_1989,
  CHINA_WB_1981,
  CHINA_WB_2022,
  FRANCE_WB_2023,
  HUNGARY_PR_1987,
  INDIA_WB_2023,
  NIGERIA_WB_2022,
  NORWAY_WB_2022,
  SLOVENIA_WB_2023,
  SOUTH_AFRICA_WB_2014,
  CubicSplineLorenzCurve,
  HybridLorenzCurve,
  InequalityEngine,
  LogNormalDistribution,
  QuantileDataset,
  NewtonRaphsonSolver,
  PchipLorenzCurve,
  SimpsonsIntegrator
} from "../../src/index.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const FONT_FAMILY = '"Times New Roman", "Liberation Serif", Times, serif';

function svgEl(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function createSvg(width: number, height: number, label: string): SVGSVGElement {
  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    role: "img",
    "aria-label": label,
    style: `display:block;max-width:${width}px;height:auto;background:#ffffff;font-family:${FONT_FAMILY};`
  }) as SVGSVGElement;
  svg.appendChild(svgEl("rect", { x: 0, y: 0, width, height, fill: "#ffffff" }));
  return svg;
}

function mountSvg(containerId: string, svg: SVGSVGElement): void {
  const host = document.getElementById(containerId);
  if (!host) return;
  host.replaceChildren(svg);
}

function polyPoints(pts: Array<[number, number]>): string {
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

function computeGini(model: HybridLorenzCurve | PchipLorenzCurve | CubicSplineLorenzCurve): number {
  const engine = new InequalityEngine(model, new SimpsonsIntegrator(), new NewtonRaphsonSolver());
  return engine.computeComprehensiveMetrics(200).giniIndex;
}

function renderGiniScale(): void {
  const svg = createSvg(
    680,
    144,
    "Horizontal Gini scale from 0 to 1 showing Slovakia 0.24, EU-27 0.30, Bulgaria 0.38, Brazil 0.52, and South Africa 0.63."
  );

  const x0 = 48;
  const x1 = 632;
  const w = x1 - x0;
  const yBar = 80;
  const mapX = (g: number) => x0 + g * w;

  // Typical range band [0.24, 0.63]
  svg.appendChild(
    svgEl("rect", {
      x: mapX(0.24),
      y: yBar - 9,
      width: mapX(0.63) - mapX(0.24),
      height: 18,
      fill: "#ededed"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: (mapX(0.24) + mapX(0.63)) / 2,
        y: yBar + 46,
        "text-anchor": "middle",
        "font-size": 12,
        fill: "#595959"
      },
      "Typical range for real countries (0.24 to 0.63)"
    )
  );

  // Subtle range bracket underneath
  svg.appendChild(
    svgEl("path", {
      d: `M ${mapX(0.24)} ${yBar + 26} L ${mapX(0.24)} ${yBar + 31} L ${mapX(0.63)} ${yBar + 31} L ${mapX(0.63)} ${yBar + 26}`,
      fill: "none",
      stroke: "#999999",
      "stroke-width": 1
    })
  );

  // Axis baseline
  svg.appendChild(
    svgEl("line", {
      x1: x0,
      y1: yBar,
      x2: x1,
      y2: yBar,
      stroke: "#000000",
      "stroke-width": 1.5
    })
  );

  // Decimal ticks
  for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1.0]) {
    const tx = mapX(t);
    svg.appendChild(
      svgEl("line", {
        x1: tx,
        y1: yBar - 4,
        x2: tx,
        y2: yBar + 4,
        stroke: "#000000",
        "stroke-width": 1
      })
    );
    svg.appendChild(
      svgEl(
        "text",
        {
          x: tx,
          y: yBar + 18,
          "text-anchor": t === 0 ? "start" : t === 1 ? "end" : "middle",
          "font-size": 11,
          fill: "#595959"
        },
        t.toFixed(1)
      )
    );
  }

  svg.appendChild(
    svgEl(
      "text",
      {
        x: x0,
        y: yBar + 33,
        "text-anchor": "start",
        "font-size": 11.5,
        fill: "#595959"
      },
      "Everyone earns the same"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: x1,
        y: yBar + 33,
        "text-anchor": "end",
        "font-size": 11.5,
        fill: "#595959"
      },
      "One person earns everything"
    )
  );

  const benchmarks: Array<{ name: string; gini: number; labelY: number }> = [
    { name: "Slovakia", gini: 0.241, labelY: 50 },
    { name: "EU-27", gini: 0.296, labelY: 26 },
    { name: "Bulgaria", gini: 0.384, labelY: 50 },
    { name: "Brazil", gini: 0.52, labelY: 50 },
    { name: "South Africa", gini: 0.63, labelY: 26 }
  ];

  for (const b of benchmarks) {
    const bx = mapX(b.gini);
    svg.appendChild(
      svgEl("line", {
        x1: bx,
        y1: b.labelY + 7,
        x2: bx,
        y2: yBar - 4,
        stroke: "#595959",
        "stroke-width": 1
      })
    );
    svg.appendChild(svgEl("circle", { cx: bx, cy: yBar, r: 4, fill: "#000000" }));
    svg.appendChild(
      svgEl(
        "text",
        {
          x: bx,
          y: b.labelY,
          "text-anchor": "middle",
          "font-size": 12,
          "font-weight": "700",
          fill: "#000000"
        },
        `${b.name} (${b.gini.toFixed(2)})`
      )
    );
  }

  mountSvg("diagram-gini-scale", svg);
}

function drawAxes(
  svg: SVGSVGElement,
  x0: number,
  y0: number,
  w: number,
  h: number,
  xTicks: number[],
  yTicks: number[],
  xLabel: string,
  yLabel: string,
  formatX: (v: number) => string,
  formatY: (v: number) => string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number
): { mapX: (x: number) => number; mapY: (y: number) => number } {
  const mapX = (x: number) => x0 + ((x - xMin) / (xMax - xMin)) * w;
  const mapY = (y: number) => y0 + h - ((y - yMin) / (yMax - yMin)) * h;

  // Faint horizontal gridlines
  for (const yt of yTicks) {
    const py = mapY(yt);
    svg.appendChild(
      svgEl("line", {
        x1: x0,
        y1: py,
        x2: x0 + w,
        y2: py,
        stroke: "#ececec",
        "stroke-width": 1
      })
    );
    svg.appendChild(
      svgEl(
        "text",
        {
          x: x0 - 8,
          y: py + 4,
          "text-anchor": "end",
          "font-size": 11,
          fill: "#595959"
        },
        formatY(yt)
      )
    );
  }

  // X ticks
  for (const xt of xTicks) {
    const px = mapX(xt);
    svg.appendChild(
      svgEl("line", {
        x1: px,
        y1: y0 + h,
        x2: px,
        y2: y0 + h + 4,
        stroke: "#000000",
        "stroke-width": 1
      })
    );
    svg.appendChild(
      svgEl(
        "text",
        {
          x: px,
          y: y0 + h + 17,
          "text-anchor": "middle",
          "font-size": 11,
          fill: "#595959"
        },
        formatX(xt)
      )
    );
  }

  // Axes
  svg.appendChild(
    svgEl("line", {
      x1: x0,
      y1: y0,
      x2: x0,
      y2: y0 + h,
      stroke: "#000000",
      "stroke-width": 1.2
    })
  );
  svg.appendChild(
    svgEl("line", {
      x1: x0,
      y1: y0 + h,
      x2: x0 + w,
      y2: y0 + h,
      stroke: "#000000",
      "stroke-width": 1.2
    })
  );

  // Axis labels
  const yLabelX = x0 - 44;
  svg.appendChild(
    svgEl(
      "text",
      {
        x: x0 + w / 2,
        y: y0 + h + 35,
        "text-anchor": "middle",
        "font-size": 12,
        fill: "#000000"
      },
      xLabel
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: yLabelX,
        y: y0 + h / 2,
        "text-anchor": "middle",
        "font-size": 12,
        fill: "#000000",
        transform: `rotate(-90 ${yLabelX} ${y0 + h / 2})`
      },
      yLabel
    )
  );

  return { mapX, mapY };
}

function renderLorenzDiagram(): void {
  const curve = new HybridLorenzCurve(BULGARIAN_NSI_2022.dataset, {
    splicePoint: 0.9
  });
  const l50 = curve.evaluate(0.5);
  const gini = computeGini(curve);

  const svg = createSvg(
    680,
    305,
    "Lorenz curve for Bulgaria (2022) showing line of equality, shaded area A, and bottom 50% earning 25.1% of income."
  );

  const { mapX, mapY } = drawAxes(
    svg,
    62,
    22,
    252,
    238,
    [0, 0.25, 0.5, 0.75, 1],
    [0, 0.25, 0.5, 0.75, 1],
    "Share of people (poorest to richest)",
    "Share of total income",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${Math.round(v * 100)}%`,
    0,
    1,
    0,
    1
  );

  // Area A polygon
  const samples: Array<[number, number]> = [];
  for (let i = 0; i <= 60; i++) {
    const p = i / 60;
    samples.push([mapX(p), mapY(curve.evaluate(p))]);
  }
  const areaPts: Array<[number, number]> = [
    [mapX(0), mapY(0)],
    [mapX(1), mapY(1)],
    ...samples.slice().reverse()
  ];
  svg.appendChild(
    svgEl("polygon", { points: polyPoints(areaPts), fill: "#eaeaea", stroke: "none" })
  );

  // Equality diagonal
  svg.appendChild(
    svgEl("line", {
      x1: mapX(0),
      y1: mapY(0),
      x2: mapX(1),
      y2: mapY(1),
      stroke: "#595959",
      "stroke-width": 1.3,
      "stroke-dasharray": "5 4"
    })
  );

  // Lorenz curve
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(samples),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );

  // Area A label
  svg.appendChild(
    svgEl(
      "text",
      {
        x: mapX(0.56),
        y: mapY(0.41),
        "text-anchor": "middle",
        "font-size": 12.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "Area A"
    )
  );

  // Highlight (0.50, L(0.50))
  const px = mapX(0.5);
  const py = mapY(l50);
  svg.appendChild(
    svgEl("line", {
      x1: px,
      y1: py,
      x2: px,
      y2: mapY(0),
      stroke: "#595959",
      "stroke-width": 1,
      "stroke-dasharray": "3 3"
    })
  );
  svg.appendChild(
    svgEl("line", {
      x1: mapX(0),
      y1: py,
      x2: px,
      y2: py,
      stroke: "#595959",
      "stroke-width": 1,
      "stroke-dasharray": "3 3"
    })
  );
  svg.appendChild(svgEl("circle", { cx: px, cy: py, r: 4.5, fill: "#000000" }));
  svg.appendChild(
    svgEl(
      "text",
      {
        x: px + 8,
        y: py + 16,
        "font-size": 11.5,
        "font-weight": "700",
        fill: "#000000"
      },
      `(${50}%, ${(l50 * 100).toFixed(1)}%)`
    )
  );

  // Right-side reading key
  const rx = 356;
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 54, "font-size": 13.5, "font-weight": "700", fill: "#000000" },
      "How to read this curve"
    )
  );
  svg.appendChild(
    svgEl("line", {
      x1: rx,
      y1: 78,
      x2: rx + 26,
      y2: 78,
      stroke: "#595959",
      "stroke-width": 1.4,
      "stroke-dasharray": "5 4"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx + 34, y: 82, "font-size": 12.5, fill: "#000000" },
      "Line of equality (Gini = 0)"
    )
  );
  svg.appendChild(
    svgEl("line", {
      x1: rx,
      y1: 106,
      x2: rx + 26,
      y2: 106,
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx + 34, y: 110, "font-size": 12.5, fill: "#000000" },
      "Bulgaria 2022 curve (deciles)"
    )
  );
  svg.appendChild(svgEl("rect", { x: rx, y: 127, width: 26, height: 14, fill: "#eaeaea" }));
  svg.appendChild(
    svgEl(
      "text",
      { x: rx + 34, y: 138, "font-size": 12.5, fill: "#000000" },
      `Gini = 2 × Area A ≈ ${gini.toFixed(3)}`
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 182, "font-size": 12, fill: "#595959" },
      "Example dot at the halfway mark:"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 202, "font-size": 12.5, fill: "#000000" },
      `The bottom 50% earn ${(l50 * 100).toFixed(1)}% of all`
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 220, "font-size": 12.5, fill: "#000000" },
      `income, leaving ${((1 - l50) * 100).toFixed(1)}% for the top half.`
    )
  );

  mountSvg("diagram-lorenz-curve", svg);
}

function renderGroupedDataDiagram(): void {
  const pts = BULGARIAN_NSI_QUINTILES_2022.dataset.points;
  const svg = createSvg(
    680,
    296,
    "Five published quintile dots from Bulgaria 2022 on a blank grid showing the empty gaps between groups and the grouped top 20%."
  );

  const { mapX, mapY } = drawAxes(
    svg,
    62,
    22,
    252,
    230,
    [0, 0.2, 0.4, 0.6, 0.8, 1],
    [0, 0.25, 0.5, 0.75, 1],
    "Share of people (5 equal groups)",
    "Share of total income",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${Math.round(v * 100)}%`,
    0,
    1,
    0,
    1
  );

  // Subtle vertical bracket bands
  for (let i = 0; i < 5; i++) {
    const startP = i * 0.2;
    svg.appendChild(
      svgEl("rect", {
        x: mapX(startP),
        y: mapY(1),
        width: mapX(startP + 0.2) - mapX(startP),
        height: mapY(0) - mapY(1),
        fill: i === 4 ? "#efefef" : i % 2 === 1 ? "#f8f8f8" : "none"
      })
    );
  }

  // Highlighted top 20% mystery outline
  svg.appendChild(
    svgEl("rect", {
      x: mapX(0.8),
      y: mapY(1),
      width: mapX(1) - mapX(0.8),
      height: mapY(0.58) - mapY(1),
      fill: "none",
      stroke: "#595959",
      "stroke-width": 1.1,
      "stroke-dasharray": "4 3"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: mapX(0.9),
        y: mapY(0.81),
        "text-anchor": "middle",
        "font-size": 24,
        "font-weight": "700",
        fill: "#595959"
      },
      "?"
    )
  );

  // Question marks inside empty middle gaps
  for (const [gp, gL] of [
    [0.3, 0.14],
    [0.5, 0.28],
    [0.7, 0.49]
  ]) {
    svg.appendChild(
      svgEl(
        "text",
        {
          x: mapX(gp),
          y: mapY(gL),
          "text-anchor": "middle",
          "font-size": 14,
          fill: "#777777"
        },
        "?"
      )
    );
  }

  // Published dots only
  for (const pt of pts) {
    svg.appendChild(
      svgEl("circle", {
        cx: mapX(pt.populationShare),
        cy: mapY(pt.incomeShare),
        r: 4.5,
        fill: "#000000"
      })
    );
  }

  // Right-side explanation
  const rx = 356;
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 54, "font-size": 13.5, "font-weight": "700", fill: "#000000" },
      "What statistical offices publish"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 80, "font-size": 12.5, fill: "#000000" },
      "Only these 4 interior dots (plus 0% and"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 98, "font-size": 12.5, fill: "#000000" },
      "100%) appear in a 5-group table."
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 136, "font-size": 12.5, "font-weight": "700", fill: "#000000" },
      "Empty gaps between dots"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 156, "font-size": 12, fill: "#595959" },
      "If a poverty line sits between 20% and"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 173, "font-size": 12, fill: "#595959" },
      "40%, the table cannot tell us where."
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 209, "font-size": 12.5, "font-weight": "700", fill: "#000000" },
      "Grouped top 20% (shaded)"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 229, "font-size": 12, fill: "#595959" },
      "The richest 1% and 0.1% are hidden"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 246, "font-size": 12, fill: "#595959" },
      "inside one single jump from 80% to 100%."
    )
  );

  mountSvg("diagram-grouped-data", svg);
}

function makeLogNormalQuintiles(sigma: number): {
  dist: LogNormalDistribution;
  dataset: QuantileDataset;
} {
  const dist = new LogNormalDistribution(sigma);
  const grid = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
  return {
    dist,
    dataset: {
      meanIncome: 1,
      points: grid.map((p) => ({
        populationShare: p,
        incomeShare: dist.evaluateLorenz(p)
      }))
    }
  };
}

function renderChordsDiagram(): void {
  const { dist, dataset } = makeLogNormalQuintiles(0.7);
  // Exact LogNormal Gini: erf(sigma / 2)
  const exactLnGini = 0.3794;
  const chordGini = new InequalityEngine(
    new PchipLorenzCurve(dataset),
    new SimpsonsIntegrator(),
    new NewtonRaphsonSolver()
  ).computeComprehensiveMetrics(200).gastwirthCertificate.lowerBound;
  const pctUnder = ((exactLnGini - chordGini) / exactLnGini) * 100;

  const svg = createSvg(
    680,
    305,
    `Straight chords connecting 5-group points sit above the true Lorenz curve, understating Gini by ${pctUnder.toFixed(1)}%.`
  );

  const { mapX, mapY } = drawAxes(
    svg,
    62,
    22,
    252,
    238,
    [0, 0.2, 0.4, 0.6, 0.8, 1],
    [0, 0.25, 0.5, 0.75, 1],
    "Share of people",
    "Share of total income",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${Math.round(v * 100)}%`,
    0,
    1,
    0,
    1
  );

  // Shade slivers between chords and true curve for each interval
  for (let i = 0; i < dataset.points.length - 1; i++) {
    const a = dataset.points[i];
    const b = dataset.points[i + 1];
    const poly: Array<[number, number]> = [
      [mapX(a.populationShare), mapY(a.incomeShare)],
      [mapX(b.populationShare), mapY(b.incomeShare)]
    ];
    for (let s = 14; s >= 0; s--) {
      const p = a.populationShare + (s / 14) * (b.populationShare - a.populationShare);
      poly.push([mapX(p), mapY(dist.evaluateLorenz(p))]);
    }
    svg.appendChild(
      svgEl("polygon", { points: polyPoints(poly), fill: "#d8d8d8", stroke: "none" })
    );
  }

  // Equality diagonal
  svg.appendChild(
    svgEl("line", {
      x1: mapX(0),
      y1: mapY(0),
      x2: mapX(1),
      y2: mapY(1),
      stroke: "#999999",
      "stroke-width": 1.1,
      "stroke-dasharray": "4 4"
    })
  );

  // True curve
  const truePts: Array<[number, number]> = [];
  for (let i = 0; i <= 80; i++) {
    const p = i / 80;
    truePts.push([mapX(p), mapY(dist.evaluateLorenz(p))]);
  }
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(truePts),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );

  // Straight chords
  const chordPts: Array<[number, number]> = dataset.points.map((pt) => [
    mapX(pt.populationShare),
    mapY(pt.incomeShare)
  ]);
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(chordPts),
      fill: "none",
      stroke: "#595959",
      "stroke-width": 1.8,
      "stroke-dasharray": "5 3"
    })
  );

  // Dots
  for (const pt of dataset.points) {
    svg.appendChild(
      svgEl("circle", {
        cx: mapX(pt.populationShare),
        cy: mapY(pt.incomeShare),
        r: 4,
        fill: "#000000"
      })
    );
  }

  // Pointer to shaded sliver in [0.8, 1.0]
  svg.appendChild(
    svgEl("line", {
      x1: mapX(0.72),
      y1: mapY(0.68),
      x2: mapX(0.89),
      y2: mapY(0.68),
      stroke: "#000000",
      "stroke-width": 1
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: mapX(0.7), y: mapY(0.68) + 4, "text-anchor": "end", "font-size": 11.5, fill: "#000000" },
      "Missed sliver"
    )
  );

  // Right-side summary
  const rx = 356;
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 54, "font-size": 13.5, "font-weight": "700", fill: "#000000" },
      "Why straight lines fall short"
    )
  );
  svg.appendChild(
    svgEl("line", {
      x1: rx,
      y1: 78,
      x2: rx + 26,
      y2: 78,
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx + 34, y: 82, "font-size": 12.5, fill: "#000000" },
      `True curve (Gini = ${exactLnGini.toFixed(3)})`
    )
  );
  svg.appendChild(
    svgEl("line", {
      x1: rx,
      y1: 106,
      x2: rx + 26,
      y2: 106,
      stroke: "#595959",
      "stroke-width": 1.8,
      "stroke-dasharray": "5 3"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx + 34, y: 110, "font-size": 12.5, fill: "#000000" },
      `Straight lines (Gini = ${chordGini.toFixed(3)})`
    )
  );
  svg.appendChild(svgEl("rect", { x: rx, y: 127, width: 26, height: 14, fill: "#d8d8d8" }));
  svg.appendChild(
    svgEl(
      "text",
      { x: rx + 34, y: 138, "font-size": 12.5, fill: "#000000" },
      `Area missed (${pctUnder.toFixed(1)}% too low)`
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 182, "font-size": 12, fill: "#595959" },
      "Real-world example (Bulgaria, 5 groups):"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 202, "font-size": 12.5, fill: "#000000" },
      "Straight lines give 0.338 instead of the"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 220, "font-size": 12.5, fill: "#000000" },
      "published 0.384 (12.0% too low)."
    )
  );

  mountSvg("diagram-chords", svg);
}

const STEEP_QUINTILES: QuantileDataset = {
  meanIncome: 1,
  points: [
    { populationShare: 0, incomeShare: 0 },
    { populationShare: 0.2, incomeShare: 0.03 },
    { populationShare: 0.4, incomeShare: 0.08 },
    { populationShare: 0.6, incomeShare: 0.15 },
    { populationShare: 0.8, incomeShare: 0.27 },
    { populationShare: 1.0, incomeShare: 1.0 }
  ]
};

function renderCubicSplineDiagram(): void {
  const cub = new CubicSplineLorenzCurve(STEEP_QUINTILES);
  const svg = createSvg(
    680,
    292,
    "Two-panel diagram showing a classic cubic spline bowing slightly on the Lorenz curve and its implied income slope dipping sharply from 0.40 down to 0.05."
  );

  // Panel titles
  svg.appendChild(
    svgEl(
      "text",
      {
        x: 178,
        y: 18,
        "text-anchor": "middle",
        "font-size": 12.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "Lorenz curve (cubic spline)"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: 520,
        y: 18,
        "text-anchor": "middle",
        "font-size": 12.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "Implied income, L'(p) (multiple of average)"
    )
  );

  // Left panel: Lorenz curve
  const left = drawAxes(
    svg,
    58,
    32,
    242,
    210,
    [0, 0.2, 0.4, 0.6, 0.8, 1],
    [0, 0.25, 0.5, 0.75, 1],
    "Share of people",
    "Share of income",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${Math.round(v * 100)}%`,
    0,
    1,
    0,
    1
  );

  svg.appendChild(
    svgEl("line", {
      x1: left.mapX(0),
      y1: left.mapY(0),
      x2: left.mapX(1),
      y2: left.mapY(1),
      stroke: "#999999",
      "stroke-width": 1.1,
      "stroke-dasharray": "4 4"
    })
  );

  const cubPts: Array<[number, number]> = [];
  for (let i = 0; i <= 90; i++) {
    const p = i / 90;
    cubPts.push([left.mapX(p), left.mapY(cub.evaluate(p))]);
  }
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(cubPts),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2
    })
  );

  // Subtle dashed circle around the wobble zone
  svg.appendChild(
    svgEl("circle", {
      cx: left.mapX(0.58),
      cy: left.mapY(0.15),
      r: 26,
      fill: "none",
      stroke: "#595959",
      "stroke-width": 1.1,
      "stroke-dasharray": "3 3"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: left.mapX(0.58),
        y: left.mapY(0.15) - 34,
        "text-anchor": "middle",
        "font-size": 11,
        fill: "#000000"
      },
      "Slight unwanted bulge"
    )
  );

  for (const pt of STEEP_QUINTILES.points) {
    svg.appendChild(
      svgEl("circle", {
        cx: left.mapX(pt.populationShare),
        cy: left.mapY(pt.incomeShare),
        r: 3.5,
        fill: "#000000"
      })
    );
  }

  // Right panel: Derivative L'(p) showing the backward dip
  const right = drawAxes(
    svg,
    392,
    32,
    258,
    210,
    [0, 0.2, 0.4, 0.6, 0.8],
    [0, 0.5, 1.0, 1.5, 2.0],
    "Share of people",
    "Income / average",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${v.toFixed(1)}×`,
    0,
    0.84,
    0,
    2.2
  );

  // Shade the backward-dip band [0.47, 0.65]
  svg.appendChild(
    svgEl("rect", {
      x: right.mapX(0.47),
      y: right.mapY(2.2),
      width: right.mapX(0.65) - right.mapX(0.47),
      height: right.mapY(0) - right.mapY(2.2),
      fill: "#eeeeee"
    })
  );

  const dPts: Array<[number, number]> = [];
  for (let i = 0; i <= 100; i++) {
    const p = (i / 100) * 0.82;
    const d = Math.max(0, Math.min(2.2, cub.derivative(p)));
    dPts.push([right.mapX(p), right.mapY(d)]);
  }
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(dPts),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );

  // Peak & trough dots
  const d50 = cub.derivative(0.5);
  const d65 = cub.derivative(0.65);
  svg.appendChild(
    svgEl("circle", { cx: right.mapX(0.5), cy: right.mapY(d50), r: 3.8, fill: "#000000" })
  );
  svg.appendChild(
    svgEl("circle", { cx: right.mapX(0.65), cy: right.mapY(d65), r: 3.8, fill: "#000000" })
  );

  svg.appendChild(
    svgEl(
      "text",
      {
        x: right.mapX(0.45),
        y: right.mapY(d50) - 18,
        "text-anchor": "middle",
        "font-size": 11,
        "font-weight": "700",
        fill: "#000000"
      },
      `50%: ${d50.toFixed(2)}×`
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: right.mapX(0.56),
        y: right.mapY(1.18),
        "text-anchor": "middle",
        "font-size": 11,
        fill: "#000000"
      },
      "Backward dip"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: right.mapX(0.56),
        y: right.mapY(1.0),
        "text-anchor": "middle",
        "font-size": 10.5,
        fill: "#595959"
      },
      "(impossible!)"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: right.mapX(0.65),
        y: right.mapY(0.24),
        "text-anchor": "middle",
        "font-size": 11,
        "font-weight": "700",
        fill: "#000000",
        stroke: "#ffffff",
        "stroke-width": 4,
        "paint-order": "stroke"
      },
      `65%: ${d65.toFixed(2)}×`
    )
  );

  mountSvg("diagram-cubic-spline", svg);
}

function renderPchipDiagram(): void {
  const cub = new CubicSplineLorenzCurve(STEEP_QUINTILES);
  const pchSteep = new PchipLorenzCurve(STEEP_QUINTILES);

  const { dist, dataset } = makeLogNormalQuintiles(0.7);
  const pchLn = new PchipLorenzCurve(dataset);
  const trueTop1 = (1 - dist.evaluateLorenz(0.99)) * 100;
  const pchTop1 = (1 - pchLn.evaluate(0.99)) * 100;

  const svg = createSvg(
    680,
    292,
    `Two-panel diagram: PCHIP removes the backward slope dip from the cubic spline, but still flattens at the top, estimating top 1% share at ${pchTop1.toFixed(1)}% instead of ${trueTop1.toFixed(1)}%.`
  );

  svg.appendChild(
    svgEl(
      "text",
      {
        x: 178,
        y: 18,
        "text-anchor": "middle",
        "font-size": 12.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "1. Fixes the backward dip (L'(p))"
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: 520,
        y: 18,
        "text-anchor": "middle",
        "font-size": 12.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "2. Still too gentle at the top (80% to 100%)"
    )
  );

  // Left panel: Derivative comparison
  const left = drawAxes(
    svg,
    58,
    32,
    242,
    210,
    [0, 0.2, 0.4, 0.6, 0.8],
    [0, 0.5, 1.0, 1.5, 2.0],
    "Share of people",
    "Income / average",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${v.toFixed(1)}×`,
    0,
    0.84,
    0,
    2.2
  );

  const cubDPts: Array<[number, number]> = [];
  const pchDPts: Array<[number, number]> = [];
  for (let i = 0; i <= 100; i++) {
    const p = (i / 100) * 0.82;
    cubDPts.push([left.mapX(p), left.mapY(Math.max(0, Math.min(2.2, cub.derivative(p))))]);
    pchDPts.push([left.mapX(p), left.mapY(Math.max(0, Math.min(2.2, pchSteep.derivative(p))))]);
  }
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(cubDPts),
      fill: "none",
      stroke: "#888888",
      "stroke-width": 1.6,
      "stroke-dasharray": "4 3"
    })
  );
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(pchDPts),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );

  svg.appendChild(
    svgEl("line", {
      x1: left.mapX(0.04),
      y1: left.mapY(1.92),
      x2: left.mapX(0.11),
      y2: left.mapY(1.92),
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: left.mapX(0.13),
        y: left.mapY(1.88),
        "font-size": 11.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "PCHIP (always rising)"
    )
  );
  svg.appendChild(
    svgEl("line", {
      x1: left.mapX(0.04),
      y1: left.mapY(1.69),
      x2: left.mapX(0.11),
      y2: left.mapY(1.69),
      stroke: "#888888",
      "stroke-width": 1.6,
      "stroke-dasharray": "4 3"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: left.mapX(0.13), y: left.mapY(1.65), "font-size": 11.5, fill: "#595959" },
      "Cubic spline (wobbles)"
    )
  );

  // Right panel: Zoomed upper tail [0.80, 1.00]
  const right = drawAxes(
    svg,
    392,
    32,
    258,
    210,
    [0.8, 0.85, 0.9, 0.95, 1.0],
    [0.5, 0.6, 0.7, 0.8, 0.9, 1.0],
    "Top 20% of people",
    "Share of total income",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${Math.round(v * 100)}%`,
    0.8,
    1.0,
    0.5,
    1.0
  );

  const trueTopPts: Array<[number, number]> = [];
  const pchTopPts: Array<[number, number]> = [];
  for (let i = 0; i <= 80; i++) {
    const p = 0.8 + (i / 80) * 0.2;
    trueTopPts.push([right.mapX(p), right.mapY(dist.evaluateLorenz(p))]);
    pchTopPts.push([right.mapX(p), right.mapY(pchLn.evaluate(p))]);
  }
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(trueTopPts),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(pchTopPts),
      fill: "none",
      stroke: "#595959",
      "stroke-width": 2,
      "stroke-dasharray": "5 3"
    })
  );

  svg.appendChild(
    svgEl("line", {
      x1: right.mapX(0.99),
      y1: right.mapY(0.5),
      x2: right.mapX(0.99),
      y2: right.mapY(1.0),
      stroke: "#bbbbbb",
      "stroke-width": 1,
      "stroke-dasharray": "2 2"
    })
  );
  svg.appendChild(
    svgEl("circle", {
      cx: right.mapX(0.99),
      cy: right.mapY(dist.evaluateLorenz(0.99)),
      r: 3.5,
      fill: "#000000"
    })
  );
  svg.appendChild(
    svgEl("circle", {
      cx: right.mapX(0.99),
      cy: right.mapY(pchLn.evaluate(0.99)),
      r: 3.5,
      fill: "#ffffff",
      stroke: "#595959",
      "stroke-width": 1.6
    })
  );

  svg.appendChild(
    svgEl("line", {
      x1: right.mapX(0.808),
      y1: right.mapY(0.958),
      x2: right.mapX(0.828),
      y2: right.mapY(0.958),
      stroke: "#000000",
      "stroke-width": 2.2
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: right.mapX(0.833),
        y: right.mapY(0.948),
        "font-size": 11.5,
        "font-weight": "700",
        fill: "#000000"
      },
      `True top 1%: ${trueTop1.toFixed(1)}%`
    )
  );
  svg.appendChild(
    svgEl("line", {
      x1: right.mapX(0.808),
      y1: right.mapY(0.89),
      x2: right.mapX(0.828),
      y2: right.mapY(0.89),
      stroke: "#595959",
      "stroke-width": 2,
      "stroke-dasharray": "5 3"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: right.mapX(0.833), y: right.mapY(0.88), "font-size": 11.5, fill: "#595959" },
      `PCHIP top 1%: ${pchTop1.toFixed(1)}%`
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: right.mapX(0.985),
        y: right.mapY(0.54),
        "text-anchor": "end",
        "font-size": 10.5,
        fill: "#595959"
      },
      "99%"
    )
  );

  mountSvg("diagram-pchip", svg);
}

function renderParetoTailDiagram(): void {
  const { dist, dataset } = makeLogNormalQuintiles(0.7);
  const pch = new PchipLorenzCurve(dataset);
  const hyb = new HybridLorenzCurve(dataset, { bodyModel: pch, splicePoint: 0.8 });

  const exactG = 0.3794;
  const hybG = computeGini(hyb);
  const pchG = computeGini(pch);
  const chordG = new InequalityEngine(
    pch,
    new SimpsonsIntegrator(),
    new NewtonRaphsonSolver()
  ).computeComprehensiveMetrics(200).gastwirthCertificate.lowerBound;

  const trueTop1 = (1 - dist.evaluateLorenz(0.99)) * 100;
  const hybTop1 = (1 - hyb.evaluate(0.99)) * 100;
  const pchTop1 = (1 - pch.evaluate(0.99)) * 100;
  const chordTop1 = (1 - dataset.points[4].incomeShare) * 0.05 * 100;

  const svg = createSvg(
    680,
    305,
    "Zoomed upper tail from 60% to 100% comparing straight chords, plain PCHIP, the true curve, and the hybrid Pareto tail joined at p* = 0.80."
  );

  const { mapX, mapY } = drawAxes(
    svg,
    62,
    24,
    286,
    236,
    [0.6, 0.7, 0.8, 0.9, 1.0],
    [0.25, 0.5, 0.75, 1.0],
    "Top 40% of people",
    "Share of total income",
    (v) => `${Math.round(v * 100)}%`,
    (v) => `${Math.round(v * 100)}%`,
    0.6,
    1.0,
    0.25,
    1.0
  );

  // Straight chords (p=0.6 -> 0.8 -> 1.0)
  const chordSlice = dataset.points
    .filter((pt) => pt.populationShare >= 0.6)
    .map((pt): [number, number] => [mapX(pt.populationShare), mapY(pt.incomeShare)]);
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(chordSlice),
      fill: "none",
      stroke: "#999999",
      "stroke-width": 1.6,
      "stroke-dasharray": "2 3"
    })
  );

  // Plain PCHIP
  const pchPts: Array<[number, number]> = [];
  const truePts: Array<[number, number]> = [];
  const hybPts: Array<[number, number]> = [];
  for (let i = 0; i <= 80; i++) {
    const p = 0.6 + (i / 80) * 0.4;
    pchPts.push([mapX(p), mapY(pch.evaluate(p))]);
    truePts.push([mapX(p), mapY(dist.evaluateLorenz(p))]);
    hybPts.push([mapX(p), mapY(hyb.evaluate(p))]);
  }
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(pchPts),
      fill: "none",
      stroke: "#595959",
      "stroke-width": 1.7,
      "stroke-dasharray": "6 3"
    })
  );
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(truePts),
      fill: "none",
      stroke: "#666666",
      "stroke-width": 1.4
    })
  );
  svg.appendChild(
    svgEl("polyline", {
      points: polyPoints(hybPts),
      fill: "none",
      stroke: "#000000",
      "stroke-width": 2.4
    })
  );

  // Diamond splice marker at p* = 0.80
  const sx = mapX(0.8);
  const sy = mapY(hyb.evaluate(0.8));
  svg.appendChild(
    svgEl("line", {
      x1: sx,
      y1: sy,
      x2: sx,
      y2: mapY(0.25),
      stroke: "#999999",
      "stroke-width": 1,
      "stroke-dasharray": "3 3"
    })
  );
  svg.appendChild(
    svgEl("polygon", {
      points: `${sx},${sy - 6} ${sx + 6},${sy} ${sx},${sy + 6} ${sx - 6},${sy}`,
      fill: "#ffffff",
      stroke: "#000000",
      "stroke-width": 2
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: sx - 8,
        y: sy - 12,
        "text-anchor": "end",
        "font-size": 11.5,
        "font-weight": "700",
        fill: "#000000"
      },
      "Tail starts (p* = 0.80)"
    )
  );

  // Right-side comparison legend
  const rx = 384;
  svg.appendChild(
    svgEl(
      "text",
      { x: rx, y: 50, "font-size": 13.5, "font-weight": "700", fill: "#000000" },
      "5-group benchmark comparison"
    )
  );

  const rows: Array<{
    stroke: string;
    dash?: string;
    width: number;
    label: string;
    stats: string;
    bold?: boolean;
  }> = [
    {
      stroke: "#000000",
      width: 2.4,
      label: "Hybrid Pareto tail",
      stats: `Gini ${hybG.toFixed(4)} · Top 1%: ${hybTop1.toFixed(1)}%`,
      bold: true
    },
    {
      stroke: "#666666",
      width: 1.4,
      label: "True curve (target)",
      stats: `Gini ${exactG.toFixed(4)} · Top 1%: ${trueTop1.toFixed(1)}%`
    },
    {
      stroke: "#595959",
      dash: "6 3",
      width: 1.7,
      label: "Plain PCHIP (no tail)",
      stats: `Gini ${pchG.toFixed(4)} · Top 1%: ${pchTop1.toFixed(1)}%`
    },
    {
      stroke: "#999999",
      dash: "2 3",
      width: 1.6,
      label: "Straight lines",
      stats: `Gini ${chordG.toFixed(4)} · Top 1%: ${chordTop1.toFixed(1)}%`
    }
  ];

  rows.forEach((row, i) => {
    const ry = 82 + i * 44;
    const lineAttrs: Record<string, string | number> = {
      x1: rx,
      y1: ry,
      x2: rx + 28,
      y2: ry,
      stroke: row.stroke,
      "stroke-width": row.width
    };
    if (row.dash) lineAttrs["stroke-dasharray"] = row.dash;
    svg.appendChild(svgEl("line", lineAttrs));
    svg.appendChild(
      svgEl(
        "text",
        {
          x: rx + 36,
          y: ry + 4,
          "font-size": 12.5,
          "font-weight": row.bold ? "700" : "400",
          fill: "#000000"
        },
        row.label
      )
    );
    svg.appendChild(
      svgEl("text", { x: rx + 36, y: ry + 20, "font-size": 11.5, fill: "#595959" }, row.stats)
    );
  });

  mountSvg("diagram-pareto-tail", svg);
}

function renderHumanInequalityDiagram(): void {
  const svg = createSvg(
    680,
    252,
    "Two towns with the exact same average income of $40,000 per year: Town A has a steady spread from $26k to $55k, while Town B has four households between $8k and $22k and one household at $145k."
  );

  const panels: Array<{
    title: string;
    subtitle: string;
    x0: number;
    values: number[];
    fill: string;
  }> = [
    {
      title: "Town A: steady spread (Gini 0.14)",
      subtitle: "Average: $40k. Everyone clears basic rent and bills.",
      x0: 54,
      values: [26, 33, 40, 46, 55],
      fill: "#595959"
    },
    {
      title: "Town B: top-heavy spread (Gini 0.56)",
      subtitle: "Same $40k average. Four of five families earn far less.",
      x0: 378,
      values: [8, 11, 14, 22, 145],
      fill: "#000000"
    }
  ];

  const yBase = 198;
  const plotH = 148;
  const maxVal = 160;
  const mapY = (v: number) => yBase - (v / maxVal) * plotH;

  for (const panel of panels) {
    const pw = 256;
    const centerX = panel.x0 + pw / 2;

    svg.appendChild(
      svgEl(
        "text",
        {
          x: centerX,
          y: 22,
          "text-anchor": "middle",
          "font-size": 12.5,
          "font-weight": "700",
          fill: "#000000"
        },
        panel.title
      )
    );

    // Light gridlines
    for (const tick of [0, 40, 80, 120, 160]) {
      const py = mapY(tick);
      svg.appendChild(
        svgEl("line", {
          x1: panel.x0,
          y1: py,
          x2: panel.x0 + pw,
          y2: py,
          stroke: tick === 40 ? "#595959" : "#ececec",
          "stroke-width": tick === 40 ? 1.2 : 1,
          ...(tick === 40 ? { "stroke-dasharray": "4 3" } : {})
        })
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: panel.x0 - 7,
            y: py + 3.5,
            "text-anchor": "end",
            "font-size": 10.5,
            fill: tick === 40 ? "#000000" : "#595959"
          },
          `$${tick}k`
        )
      );
    }

    // Label the $40k average line
    svg.appendChild(
      svgEl(
        "text",
        {
          x: panel.x0 + 4,
          y: mapY(40) - 5,
          "font-size": 10,
          fill: "#595959"
        },
        "Average ($40k)"
      )
    );

    // Baseline
    svg.appendChild(
      svgEl("line", {
        x1: panel.x0,
        y1: yBase,
        x2: panel.x0 + pw,
        y2: yBase,
        stroke: "#000000",
        "stroke-width": 1.2
      })
    );

    // Bars
    const slotW = pw / 5;
    const barW = 30;
    panel.values.forEach((val, idx) => {
      const bx = panel.x0 + idx * slotW + (slotW - barW) / 2;
      const by = mapY(val);
      const bh = yBase - by;
      svg.appendChild(
        svgEl("rect", {
          x: bx,
          y: by,
          width: barW,
          height: bh,
          fill: panel.fill
        })
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: bx + barW / 2,
            y: by - 4,
            "text-anchor": "middle",
            "font-size": 10,
            "font-weight": "700",
            fill: "#000000",
            stroke: "#ffffff",
            "stroke-width": 3,
            "paint-order": "stroke"
          },
          `$${val}k`
        )
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: bx + barW / 2,
            y: yBase + 15,
            "text-anchor": "middle",
            "font-size": 10,
            fill: "#595959"
          },
          `H${idx + 1}`
        )
      );
    });

    svg.appendChild(
      svgEl(
        "text",
        {
          x: centerX,
          y: 236,
          "text-anchor": "middle",
          "font-size": 11.5,
          fill: "#595959"
        },
        panel.subtitle
      )
    );
  }

  mountSvg("diagram-human-inequality", svg);
}

function renderGiniVsWelfareDiagram(): void {
  const svg = createSvg(
    680,
    305,
    "Scatter plot comparing official Gini coefficient on the horizontal axis against average annual income in USD PPP on the vertical axis for 10 countries and historical surveys, showing China 1981 and Norway 2022 have nearly the same Gini but a 65x gap in average income."
  );

  const { mapX, mapY } = drawAxes(
    svg,
    68,
    24,
    580,
    230,
    [0.2, 0.3, 0.4, 0.5, 0.6],
    [0, 10000, 20000, 30000],
    "Gini coefficient (lower = more equal)",
    "Average annual income (PPP)",
    (v) => v.toFixed(1),
    (v) => (v === 0 ? "$0" : `$${Math.round(v / 1000)}k`),
    0.18,
    0.66,
    0,
    34000
  );

  // Dashed guide comparing China 1981 (~0.28, $480) and Norway 2022 (~0.27, $31,200)
  svg.appendChild(
    svgEl("line", {
      x1: mapX(CHINA_WB_1981.metadata.officialGini),
      y1: mapY(CHINA_WB_1981.dataset.meanIncome),
      x2: mapX(NORWAY_WB_2022.metadata.officialGini),
      y2: mapY(NORWAY_WB_2022.dataset.meanIncome),
      stroke: "#999999",
      "stroke-width": 1.2,
      "stroke-dasharray": "4 3"
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      {
        x: mapX(0.283),
        y: mapY(15600),
        "font-size": 11,
        fill: "#595959"
      },
      "Similar Gini, ~65x gap in average income"
    )
  );

  const points: Array<{
    label: string;
    gini: number;
    mean: number;
    dx: number;
    dy: number;
    anchor: string;
  }> = [
    {
      label: "Norway 2022 ($31k)",
      gini: NORWAY_WB_2022.metadata.officialGini,
      mean: NORWAY_WB_2022.dataset.meanIncome,
      dx: 9,
      dy: 4,
      anchor: "start"
    },
    {
      label: "France 2023 ($24k)",
      gini: FRANCE_WB_2023.metadata.officialGini,
      mean: FRANCE_WB_2023.dataset.meanIncome,
      dx: 9,
      dy: 4,
      anchor: "start"
    },
    {
      label: "Slovenia 2023 ($20k)",
      gini: SLOVENIA_WB_2023.metadata.officialGini,
      mean: SLOVENIA_WB_2023.dataset.meanIncome,
      dx: 2,
      dy: 17,
      anchor: "middle"
    },
    {
      label: "Bulgaria 1989 ($10k)",
      gini: BULGARIA_PR_1989.metadata.officialGini,
      mean: BULGARIA_PR_1989.dataset.meanIncome,
      dx: 9,
      dy: -6,
      anchor: "start"
    },
    {
      label: "Hungary 1987 ($8k)",
      gini: HUNGARY_PR_1987.metadata.officialGini,
      mean: HUNGARY_PR_1987.dataset.meanIncome,
      dx: 8,
      dy: 14,
      anchor: "start"
    },
    {
      label: "China 2022 ($6.3k)",
      gini: CHINA_WB_2022.metadata.officialGini,
      mean: CHINA_WB_2022.dataset.meanIncome,
      dx: 9,
      dy: -4,
      anchor: "start"
    },
    {
      label: "South Africa 2014 ($5.4k)",
      gini: SOUTH_AFRICA_WB_2014.metadata.officialGini,
      mean: SOUTH_AFRICA_WB_2014.dataset.meanIncome,
      dx: -9,
      dy: -8,
      anchor: "end"
    },
    {
      label: "India 2023 ($2.4k)",
      gini: INDIA_WB_2023.metadata.officialGini,
      mean: INDIA_WB_2023.dataset.meanIncome,
      dx: -10,
      dy: -10,
      anchor: "middle"
    },
    {
      label: "Nigeria 2022 ($1.5k)",
      gini: NIGERIA_WB_2022.metadata.officialGini,
      mean: NIGERIA_WB_2022.dataset.meanIncome,
      dx: 9,
      dy: 3,
      anchor: "start"
    },
    {
      label: "China 1981 ($480)",
      gini: CHINA_WB_1981.metadata.officialGini,
      mean: CHINA_WB_1981.dataset.meanIncome,
      dx: 0,
      dy: -14,
      anchor: "middle"
    }
  ];

  for (const pt of points) {
    const cx = mapX(pt.gini);
    const cy = mapY(pt.mean);
    svg.appendChild(svgEl("circle", { cx, cy, r: 4, fill: "#000000" }));
    svg.appendChild(
      svgEl(
        "text",
        {
          x: cx + pt.dx,
          y: cy + pt.dy,
          "text-anchor": pt.anchor,
          "font-size": 10.5,
          fill: "#000000",
          stroke: "#ffffff",
          "stroke-width": 3,
          "paint-order": "stroke"
        },
        pt.label
      )
    );
  }

  mountSvg("diagram-gini-vs-welfare", svg);
}

export function renderExplainerDiagrams(): void {
  if (typeof document === "undefined") return;
  renderHumanInequalityDiagram();
  renderGiniScale();
  renderLorenzDiagram();
  renderGroupedDataDiagram();
  renderChordsDiagram();
  renderCubicSplineDiagram();
  renderPchipDiagram();
  renderParetoTailDiagram();
  renderGiniVsWelfareDiagram();
}
