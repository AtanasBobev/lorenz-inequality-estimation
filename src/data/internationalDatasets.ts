import { CensusBenchmarkEntry } from "./censusDatasets.js";

// Norway 2022 income distribution (World Bank WDI shares with Eurostat PPS poverty line)
export const NORWAY_WB_2022: CensusBenchmarkEntry = {
  metadata: {
    country: "Norway",
    year: 2022,
    agency: "World Bank WDI / Eurostat",
    officialGini: 0.269,
    povertyLine: 16254,
    currency: "EUR (PPS)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "After-tax (equivalised disposable) income",
    notes:
      "World Bank 2022 income shares (D1, quintiles, D10) with Eurostat 60%-of-median poverty threshold (PPS)."
  },
  dataset: {
    meanIncome: 31200,
    points: [
      { populationShare: 0.0, incomeShare: 0.0 },
      { populationShare: 0.1, incomeShare: 0.036 },
      { populationShare: 0.2, incomeShare: 0.091 },
      { populationShare: 0.4, incomeShare: 0.234 },
      { populationShare: 0.6, incomeShare: 0.413 },
      { populationShare: 0.8, incomeShare: 0.642 },
      { populationShare: 0.9, incomeShare: 0.784 },
      { populationShare: 1.0, incomeShare: 1.0 }
    ]
  }
};

// Germany 2022 income distribution (World Bank WDI shares with Eurostat PPS poverty line)
export const GERMANY_WB_2022: CensusBenchmarkEntry = {
  metadata: {
    country: "Germany",
    year: 2022,
    agency: "World Bank WDI",
    officialGini: 0.337,
    povertyLine: 13918,
    currency: "EUR (PPS)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "After-tax (equivalised disposable) income",
    notes:
      "World Bank WDI 2022 distribution (D1, quintiles, D10) with Eurostat at-risk-of-poverty threshold (PPS)."
  },
  dataset: {
    meanIncome: 26300,
    points: [
      { populationShare: 0.0, incomeShare: 0.0 },
      { populationShare: 0.1, incomeShare: 0.023 },
      { populationShare: 0.2, incomeShare: 0.069 },
      { populationShare: 0.4, incomeShare: 0.197 },
      { populationShare: 0.6, incomeShare: 0.367 },
      { populationShare: 0.8, incomeShare: 0.591 },
      { populationShare: 0.9, incomeShare: 0.738 },
      { populationShare: 1.0, incomeShare: 1.0 }
    ]
  }
};

// Brazil 2022 income distribution (World Bank WDI / IBGE PNAD)
export const BRAZIL_WB_2022: CensusBenchmarkEntry = {
  metadata: {
    country: "Brazil",
    year: 2022,
    agency: "World Bank WDI / IBGE PNAD",
    officialGini: 0.52,
    povertyLine: 2500,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita disposable income / welfare (PPP)",
    notes:
      "World Bank WDI 2022 distribution (D1, quintiles, D10) with upper-middle-income poverty line ($6.85/day PPP)."
  },
  dataset: {
    meanIncome: 8800,
    points: [
      { populationShare: 0.0, incomeShare: 0.0 },
      { populationShare: 0.1, incomeShare: 0.013 },
      { populationShare: 0.2, incomeShare: 0.036 },
      { populationShare: 0.4, incomeShare: 0.117 },
      { populationShare: 0.6, incomeShare: 0.245 },
      { populationShare: 0.8, incomeShare: 0.446 },
      { populationShare: 0.9, incomeShare: 0.593 },
      { populationShare: 1.0, incomeShare: 1.0 }
    ]
  }
};

// South Africa benchmark survey (World Bank PIP / Stats SA)
export const SOUTH_AFRICA_WB_2014: CensusBenchmarkEntry = {
  metadata: {
    country: "South Africa",
    year: 2014,
    agency: "World Bank PIP / Stats SA",
    officialGini: 0.63,
    povertyLine: 2500,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita disposable income / welfare (PPP)",
    notes:
      "World Bank PIP benchmark survey (D1, quintiles, D10) with upper-middle-income poverty line ($6.85/day PPP)."
  },
  dataset: {
    meanIncome: 5400,
    points: [
      { populationShare: 0.0, incomeShare: 0.0 },
      { populationShare: 0.1, incomeShare: 0.009 },
      { populationShare: 0.2, incomeShare: 0.024 },
      { populationShare: 0.4, incomeShare: 0.072 },
      { populationShare: 0.6, incomeShare: 0.154 },
      { populationShare: 0.8, incomeShare: 0.319 },
      { populationShare: 0.9, incomeShare: 0.495 },
      { populationShare: 1.0, incomeShare: 1.0 }
    ]
  }
};

export const INTERNATIONAL_BENCHMARK_CATALOG: readonly CensusBenchmarkEntry[] = [
  NORWAY_WB_2022,
  GERMANY_WB_2022,
  BRAZIL_WB_2022,
  SOUTH_AFRICA_WB_2014
];
