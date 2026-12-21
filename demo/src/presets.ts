import {
  QuantileDataset,
  CensusBenchmarkEntry,
  BULGARIAN_NSI_2022,
  BULGARIAN_NSI_QUINTILES_2022,
  EUROSTAT_EU27_2022,
  US_CENSUS_CPS_2022,
  NORWAY_WB_2022,
  GERMANY_WB_2022,
  BRAZIL_WB_2022,
  SOUTH_AFRICA_WB_2014,
  LogNormalDistribution,
  SinghMaddalaDistribution,
  DagumDistribution
} from "../../src/index.js";

export interface PresetResult {
  dataset: QuantileDataset;
  poverty: number;
  currency: string;
  benchmarkGini: number | null;
  benchmarkLabel: string | null;
  benchmarkType: "synthetic" | "empirical" | null;
  incomeConceptLabel: string | null;
}

function fromBenchmark(
  entry: CensusBenchmarkEntry,
  label: string,
  currencyOverride?: string
): PresetResult {
  return {
    dataset: {
      meanIncome: entry.dataset.meanIncome,
      points: entry.dataset.points.map((pt) => ({ ...pt }))
    },
    poverty: entry.metadata.povertyLine,
    currency: currencyOverride ?? entry.metadata.currency,
    benchmarkGini: entry.metadata.officialGini,
    benchmarkLabel: label,
    benchmarkType: "empirical",
    incomeConceptLabel: entry.metadata.incomeConceptLabel
  };
}

export function loadPreset(key: string): PresetResult {
  switch (key) {
    case "bg_nsi_2022":
      return fromBenchmark(BULGARIAN_NSI_2022, "NSI 2022 HBS Microdata", "EUR");
    case "bg_nsi_quintiles":
      return fromBenchmark(BULGARIAN_NSI_QUINTILES_2022, "NSI 2022 Summary Quintiles", "EUR");
    case "eurostat_2022":
      return fromBenchmark(EUROSTAT_EU27_2022, "Eurostat EU-SILC (EU-27)", "EUR");
    case "us_census_2022":
      return fromBenchmark(US_CENSUS_CPS_2022, "US Census Bureau CPS ASEC");
    case "no_wb_2022":
      return fromBenchmark(NORWAY_WB_2022, "World Bank WDI (Norway 2022)", "EUR");
    case "de_wb_2022":
      return fromBenchmark(GERMANY_WB_2022, "World Bank WDI (Germany 2022)", "EUR");
    case "br_wb_2022":
      return fromBenchmark(BRAZIL_WB_2022, "World Bank WDI (Brazil 2022)", "USD");
    case "za_wb_2014":
      return fromBenchmark(SOUTH_AFRICA_WB_2014, "World Bank PIP (South Africa 2014)", "USD");
    case "syn_lognormal": {
      const syn = new LogNormalDistribution(0.7);
      return {
        dataset: syn.sampleQuantiles(10, 25000),
        poverty: 12000,
        currency: "EUR",
        benchmarkGini: syn.theoreticalGini,
        benchmarkLabel: "Exact Closed-Form (erf(σ/2))",
        benchmarkType: "synthetic",
        incomeConceptLabel: "Synthetic distribution (exact analytical baseline)"
      };
    }
    case "syn_singh_maddala": {
      const syn = new SinghMaddalaDistribution(2.8, 1.7);
      return {
        dataset: syn.sampleQuantiles(10, 24000),
        poverty: 11500,
        currency: "EUR",
        benchmarkGini: syn.theoreticalGini,
        benchmarkLabel: "Exact Analytical (Beta/Gamma)",
        benchmarkType: "synthetic",
        incomeConceptLabel: "Synthetic distribution (exact analytical baseline)"
      };
    }
    case "syn_dagum": {
      const syn = new DagumDistribution(3.5, 0.7);
      return {
        dataset: syn.sampleQuantiles(10, 26000),
        poverty: 12500,
        currency: "EUR",
        benchmarkGini: syn.theoreticalGini,
        benchmarkLabel: "Exact Analytical (Beta/Gamma)",
        benchmarkType: "synthetic",
        incomeConceptLabel: "Synthetic distribution (exact analytical baseline)"
      };
    }
    default:
      return fromBenchmark(BULGARIAN_NSI_2022, "Bulgarian NSI 2022", "EUR");
  }
}
