import { CensusBenchmarkEntry } from "./censusDatasets.js";
import { QuantilePoint } from "../core/types.js";

function decilePoints(cumShares: readonly number[]): readonly QuantilePoint[] {
  return cumShares.map((incomeShare, idx) => ({
    populationShare: Number((idx / 10).toFixed(1)),
    incomeShare
  }));
}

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

// Slovakia 2023 (World Bank PIP national deciles)
export const SLOVAKIA_WB_2023: CensusBenchmarkEntry = {
  metadata: {
    country: "Slovakia",
    year: 2023,
    agency: "World Bank PIP",
    officialGini: 0.2382,
    povertyLine: 4600,
    currency: "USD (PPP)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2023 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 9288,
    points: decilePoints([
      0, 0.0326, 0.0905, 0.1615, 0.2434, 0.3345, 0.436, 0.548, 0.6717, 0.8121, 1
    ])
  }
};

// Slovenia 2023 (World Bank PIP national deciles)
export const SLOVENIA_WB_2023: CensusBenchmarkEntry = {
  metadata: {
    country: "Slovenia",
    year: 2023,
    agency: "World Bank PIP",
    officialGini: 0.2468,
    povertyLine: 10000,
    currency: "USD (PPP)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2023 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 19969,
    points: decilePoints([
      0, 0.0412, 0.1004, 0.1692, 0.246, 0.3311, 0.426, 0.5316, 0.652, 0.7937, 1
    ])
  }
};

// France 2023 (World Bank PIP national deciles)
export const FRANCE_WB_2023: CensusBenchmarkEntry = {
  metadata: {
    country: "France",
    year: 2023,
    agency: "World Bank PIP",
    officialGini: 0.3181,
    povertyLine: 12200,
    currency: "USD (PPP)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2023 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 24383,
    points: decilePoints([0, 0.03, 0.0769, 0.1361, 0.206, 0.2863, 0.3777, 0.4818, 0.6027, 0.75, 1])
  }
};

// Japan 2020 (World Bank PIP national deciles)
export const JAPAN_WB_2020: CensusBenchmarkEntry = {
  metadata: {
    country: "Japan",
    year: 2020,
    agency: "World Bank PIP",
    officialGini: 0.3234,
    povertyLine: 8800,
    currency: "USD (PPP)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2020 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 17559,
    points: decilePoints([
      0, 0.0228, 0.0683, 0.1271, 0.1981, 0.2802, 0.3739, 0.4813, 0.6064, 0.7571, 1
    ])
  }
};

// United Kingdom 2021 (World Bank PIP national deciles)
export const UK_WB_2021: CensusBenchmarkEntry = {
  metadata: {
    country: "United Kingdom",
    year: 2021,
    agency: "World Bank PIP",
    officialGini: 0.3242,
    povertyLine: 11700,
    currency: "USD (PPP)",
    incomeConcept: "equivalised_disposable",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2021 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 23477,
    points: decilePoints([
      0, 0.0294, 0.0758, 0.133, 0.2003, 0.2792, 0.3707, 0.4759, 0.5997, 0.7499, 1
    ])
  }
};

// Hungary (People's Republic) 1987 (World Bank PIP historical survey)
export const HUNGARY_PR_1987: CensusBenchmarkEntry = {
  metadata: {
    country: "Hungary (People's Republic)",
    year: 1987,
    agency: "World Bank PIP (Historical)",
    officialGini: 0.2088,
    povertyLine: 4000,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita income, historic socialist-era survey (USD PPP)",
    notes: "World Bank PIP 1987 late-socialist household income survey (10 deciles)."
  },
  dataset: {
    meanIncome: 8041,
    points: decilePoints([
      0, 0.0507, 0.1143, 0.1874, 0.2684, 0.3571, 0.4536, 0.5589, 0.6755, 0.8098, 1
    ])
  }
};

// India 2023 (World Bank PIP national consumption deciles)
export const INDIA_WB_2023: CensusBenchmarkEntry = {
  metadata: {
    country: "India",
    year: 2023,
    agency: "World Bank PIP",
    officialGini: 0.23,
    povertyLine: 1332,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita household consumption (USD PPP, lower than income Gini)",
    notes: "World Bank PIP 2023 national consumption survey (10 deciles)."
  },
  dataset: {
    meanIncome: 2428,
    points: decilePoints([
      0, 0.0487, 0.1107, 0.181, 0.2588, 0.3441, 0.4377, 0.5413, 0.6579, 0.7948, 1
    ])
  }
};

// Bulgaria (People's Republic) 1989 (World Bank PIP historical survey)
export const BULGARIA_PR_1989: CensusBenchmarkEntry = {
  metadata: {
    country: "Bulgaria (People's Republic)",
    year: 1989,
    agency: "World Bank PIP (Historical)",
    officialGini: 0.2343,
    povertyLine: 5000,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita consumption, pre-transition 1989 survey (USD PPP)",
    notes: "World Bank PIP 1989 pre-transition consumption survey (10 deciles)."
  },
  dataset: {
    meanIncome: 10140,
    points: decilePoints([
      0, 0.0456, 0.1045, 0.1737, 0.2519, 0.3387, 0.4345, 0.5406, 0.6598, 0.7997, 1
    ])
  }
};

// China (Early reform) 1981 (World Bank PIP historical survey)
export const CHINA_WB_1981: CensusBenchmarkEntry = {
  metadata: {
    country: "China (Early reform)",
    year: 1981,
    agency: "World Bank PIP (Historical)",
    officialGini: 0.2817,
    povertyLine: 400,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita income, 1981 early-reform survey (USD PPP)",
    notes: "World Bank PIP 1981 early-reform national survey (10 deciles)."
  },
  dataset: {
    meanIncome: 480,
    points: decilePoints([
      0, 0.0367, 0.0884, 0.151, 0.2231, 0.3046, 0.3968, 0.5028, 0.6284, 0.7827, 1
    ])
  }
};

// Russia 2023 (World Bank PIP national income deciles)
export const RUSSIA_WB_2023: CensusBenchmarkEntry = {
  metadata: {
    country: "Russia",
    year: 2023,
    agency: "World Bank PIP",
    officialGini: 0.3301,
    povertyLine: 5000,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2023 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 15006,
    points: decilePoints([
      0, 0.0313, 0.0767, 0.1321, 0.1979, 0.2743, 0.3626, 0.4658, 0.59, 0.749, 1
    ])
  }
};

// Nigeria 2022 (World Bank PIP national consumption deciles)
export const NIGERIA_WB_2022: CensusBenchmarkEntry = {
  metadata: {
    country: "Nigeria",
    year: 2022,
    agency: "World Bank PIP",
    officialGini: 0.3389,
    povertyLine: 785,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita household consumption (USD PPP)",
    notes: "World Bank PIP 2022 national consumption survey (10 deciles)."
  },
  dataset: {
    meanIncome: 1517,
    points: decilePoints([
      0, 0.03, 0.075, 0.1302, 0.1951, 0.2708, 0.3588, 0.4617, 0.5843, 0.7373, 1
    ])
  }
};

// Indonesia 2025 (World Bank PIP national consumption deciles)
export const INDONESIA_WB_2025: CensusBenchmarkEntry = {
  metadata: {
    country: "Indonesia",
    year: 2025,
    agency: "World Bank PIP",
    officialGini: 0.3443,
    povertyLine: 1332,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita household consumption (USD PPP)",
    notes: "World Bank PIP 2025 national consumption survey (10 deciles)."
  },
  dataset: {
    meanIncome: 3196,
    points: decilePoints([
      0, 0.0351, 0.0825, 0.1384, 0.2019, 0.2742, 0.3572, 0.4536, 0.5679, 0.7132, 1
    ])
  }
};

// China 2022 (World Bank PIP national consumption deciles)
export const CHINA_WB_2022: CensusBenchmarkEntry = {
  metadata: {
    country: "China",
    year: 2022,
    agency: "World Bank PIP",
    officialGini: 0.3605,
    povertyLine: 2500,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita household consumption (USD PPP)",
    notes: "World Bank PIP 2022 national consumption survey (10 deciles)."
  },
  dataset: {
    meanIncome: 6284,
    points: decilePoints([
      0, 0.0309, 0.0728, 0.1247, 0.1865, 0.2589, 0.3434, 0.4428, 0.5626, 0.7164, 1
    ])
  }
};

// Mexico 2024 (World Bank PIP national income deciles)
export const MEXICO_WB_2024: CensusBenchmarkEntry = {
  metadata: {
    country: "Mexico",
    year: 2024,
    agency: "World Bank PIP",
    officialGini: 0.4263,
    povertyLine: 2500,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita disposable income (USD PPP)",
    notes: "World Bank PIP 2024 national income distribution (10 deciles)."
  },
  dataset: {
    meanIncome: 7308,
    points: decilePoints([0, 0.0214, 0.0565, 0.1016, 0.1566, 0.222, 0.3, 0.3942, 0.5109, 0.6658, 1])
  }
};

// Russia (Post-Soviet) 1993 (World Bank PIP historical survey)
export const RUSSIA_WB_1993: CensusBenchmarkEntry = {
  metadata: {
    country: "Russia (Post-Soviet)",
    year: 1993,
    agency: "World Bank PIP (Historical)",
    officialGini: 0.4539,
    povertyLine: 2500,
    currency: "USD (PPP)",
    incomeConcept: "per_capita_welfare",
    incomeConceptLabel: "Per-capita consumption, 1993 post-Soviet transition (USD PPP)",
    notes: "World Bank PIP 1993 post-Soviet transition consumption survey (10 deciles)."
  },
  dataset: {
    meanIncome: 5768,
    points: decilePoints([
      0, 0.0175, 0.0465, 0.0867, 0.1383, 0.2021, 0.2799, 0.3749, 0.4936, 0.6529, 1
    ])
  }
};

export const INTERNATIONAL_BENCHMARK_CATALOG: readonly CensusBenchmarkEntry[] = [
  NORWAY_WB_2022,
  GERMANY_WB_2022,
  BRAZIL_WB_2022,
  SOUTH_AFRICA_WB_2014,
  SLOVAKIA_WB_2023,
  SLOVENIA_WB_2023,
  FRANCE_WB_2023,
  JAPAN_WB_2020,
  UK_WB_2021,
  HUNGARY_PR_1987,
  INDIA_WB_2023,
  BULGARIA_PR_1989,
  CHINA_WB_1981,
  RUSSIA_WB_2023,
  NIGERIA_WB_2022,
  INDONESIA_WB_2025,
  CHINA_WB_2022,
  MEXICO_WB_2024,
  RUSSIA_WB_1993
];
