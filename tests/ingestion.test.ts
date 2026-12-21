import { describe, it, expect } from "vitest";
import { DatasetParser } from "../src/data/DatasetParser.js";
import {
  validateQuantilePoints,
  validateEconomicParameters,
  autoRepairQuantiles
} from "../demo/src/validation.js";

describe("DatasetParser - Ingestion and Validation", () => {
  it("parses standard comma-separated CSV with headers", () => {
    const csv = `
population,income_share
0.2,0.05
0.4,0.14
0.6,0.28
0.8,0.51
1.0,1.00
    `.trim();

    const result = DatasetParser.parseDelimited(csv, { name: "Test CSV" });
    expect(result.p).toHaveLength(6);
    expect(result.p[0]).toBe(0);
    expect(result.L[0]).toBe(0);
    expect(result.p[5]).toBe(1);
    expect(result.L[5]).toBe(1);
    expect(result.name).toBe("Test CSV");
  });

  it("handles percentage tokens automatically", () => {
    const csv = `
pop_pct,share_pct
20%, 5.0%
40%, 14.0%
60%, 28.0%
80%, 51.0%
100%, 100.0%
    `.trim();

    const result = DatasetParser.parseDelimited(csv);
    expect(result.p[1]).toBeCloseTo(0.2);
    expect(result.L[1]).toBeCloseTo(0.05);
    expect(result.p[5]).toBeCloseTo(1.0);
    expect(result.L[5]).toBeCloseTo(1.0);
  });

  it("detects marginal shares and accumulates them", () => {
    const marginalCsv = `
p,marginal_share
0.2, 0.05
0.4, 0.09
0.6, 0.14
0.8, 0.23
1.0, 0.49
    `.trim();

    const result = DatasetParser.parseDelimited(marginalCsv, { assumeCumulative: false });
    expect(result.L[1]).toBeCloseTo(0.05);
    expect(result.L[2]).toBeCloseTo(0.14);
    expect(result.L[5]).toBeCloseTo(1.0);
  });

  it("parses tab-separated (TSV) and semicolon-separated tables", () => {
    const tsv = "0.2\t0.05\n0.4\t0.14\n0.6\t0.28\n0.8\t0.51\n1.0\t1.0";
    const resTsv = DatasetParser.parseDelimited(tsv);
    expect(resTsv.p).toHaveLength(6);

    const semi = "0.2;0.05\n0.4;0.14\n0.6;0.28\n0.8;0.51\n1.0;1.0";
    const resSemi = DatasetParser.parseDelimited(semi);
    expect(resSemi.L[1]).toBeCloseTo(0.05);
  });

  it("parses JSON format correctly", () => {
    const jsonStr = JSON.stringify([
      { p: 0.2, L: 0.05 },
      { p: 0.4, L: 0.14 },
      { p: 0.6, L: 0.28 },
      { p: 0.8, L: 0.51 },
      { p: 1.0, L: 1.0 }
    ]);

    const result = DatasetParser.parseJson(jsonStr, { name: "JSON Deciles" });
    expect(result.p).toHaveLength(6);
    expect(result.L[4]).toBeCloseTo(0.51);
    expect(result.name).toBe("JSON Deciles");
  });

  it("throws descriptive errors on invalid inputs", () => {
    const invalidMonotonicity = "0.2,0.05\n0.1,0.14\n1.0,1.0";
    expect(() => DatasetParser.parseDelimited(invalidMonotonicity)).toThrow();

    const invalidSuperDiagonal = "0.2,0.30\n1.0,1.0";
    expect(() => DatasetParser.parseDelimited(invalidSuperDiagonal)).toThrow();

    const corruptValues = "0.2,0.05\n0.5,abc\n1.0,1.0";
    expect(() => DatasetParser.parseDelimited(corruptValues)).toThrow();
  });

  it("exports data round-trip to CSV and JSON", () => {
    const orig = {
      p: [0, 0.2, 0.5, 1.0],
      L: [0, 0.05, 0.25, 1.0],
      name: "Roundtrip"
    };

    const csvOut = DatasetParser.toCsv(orig);
    expect(csvOut).toContain("population,income_share");

    const jsonOut = DatasetParser.toJson(orig);
    const reParsed = DatasetParser.parseJson(jsonOut);
    expect(reParsed.p).toHaveLength(4);
    expect(reParsed.L[2]).toBeCloseTo(0.25);
  });

  it("handles diverse JSON schemas, scale normalizations, and validation edge cases", () => {
    // 0-100 scale without '%' symbol and marginal non-cumulative shares
    const pctScaleCsv = "p,L\n20, 15\n40, 10\n60, 20\n80, 25\n100, 30\nsingle_token_line";
    const parsedPct = DatasetParser.parseDelimited(pctScaleCsv);
    expect(parsedPct.p[1]).toBeCloseTo(0.2);
    expect(parsedPct.L[5]).toBeCloseTo(1.0);

    // Marginal shares for interior knots whose unscaled sum is outside (0.8, 1.2)
    const smallMarginalCsv = "0.5, 0.1\n0.8, 0.2";
    const parsedSmall = DatasetParser.parseDelimited(smallMarginalCsv, {
      assumeCumulative: false
    });
    expect(parsedSmall.L[2]).toBeCloseTo(0.3);
    expect(parsedSmall.L[3]).toBeCloseTo(1.0);

    // JSON object with { p, L, name, meanIncome }
    const objJson = JSON.stringify({
      name: "ObjDataset",
      meanIncome: 32000,
      p: [0, 0.5, 1],
      L: [0, 0.25, 1]
    });
    const parsedObj = DatasetParser.parseJson(objJson);
    expect(parsedObj.name).toBe("ObjDataset");
    expect(parsedObj.meanIncome).toBe(32000);

    // JSON object with { population, income } and fallback options
    const altObjJson = JSON.stringify({
      population: [0, 0.5, 1],
      income: [0, 0.2, 1]
    });
    const parsedAlt = DatasetParser.parseJson(altObjJson, {
      name: "FallbackName",
      meanIncome: 18000
    });
    expect(parsedAlt.name).toBe("FallbackName");
    expect(parsedAlt.meanIncome).toBe(18000);

    // JSON object with { quantiles: [{ population, income }] } and meanIncome
    const wrappedJson = JSON.stringify({
      meanIncome: 41000,
      quantiles: [
        { population: 0.5, income: 0.2 },
        { population: 1.0, income: 1.0 }
      ]
    });
    const parsedWrapped = DatasetParser.parseJson(wrappedJson, { name: "Wrapped" });
    expect(parsedWrapped.meanIncome).toBe(41000);

    // Convert to QuantileDataset with and without defaultMeanIncome
    const dsWithMean = DatasetParser.toQuantileDataset(parsedWrapped);
    expect(dsWithMean.meanIncome).toBe(41000);
    const dsDefaultMean = DatasetParser.toQuantileDataset({ p: [0, 1], L: [0, 1] }, 15000);
    expect(dsDefaultMean.meanIncome).toBe(15000);

    // toJson without name uses default name
    const unnamedJson = DatasetParser.toJson({ p: [0, 1], L: [0, 1] });
    expect(unnamedJson).toContain("Lorenz Dataset");

    // Error paths
    expect(() => DatasetParser.parseDelimited("0.5,0.2")).toThrow(/at least two data points/);
    expect(() => DatasetParser.parseDelimited("p,L\n0.5,0.2\nbad_single_token")).toThrow(
      /Insufficient valid data points/
    );
    expect(() => DatasetParser.parseJson("{bad json")).toThrow(/Invalid JSON/);
    expect(() => DatasetParser.parseJson(JSON.stringify([{ p: 0.5, L: 0.2 }]))).toThrow(
      /at least two quantile objects/
    );
    expect(() =>
      DatasetParser.parseJson(
        JSON.stringify([
          { p: 0.5, L: "bad" },
          { p: 1.0, L: 1.0 }
        ])
      )
    ).toThrow(/Invalid numerical properties/);
    expect(() => DatasetParser.parseJson("[null, null]")).toThrow(/Invalid quantile object/);
    expect(() => DatasetParser.parseJson("[1, 2]")).toThrow(/Invalid quantile object/);
    expect(() =>
      DatasetParser.parseJson(JSON.stringify({ p: [0, 0.5, 1], L: [0, 0.2, 1], meanIncome: -500 }))
    ).toThrow(/meanIncome/);
    expect(() =>
      DatasetParser.parseJson(JSON.stringify({ p: [0, 0.5, 1], L: [0, 0.2, 1], meanIncome: "bad" }))
    ).toThrow(/meanIncome/);
    expect(() => DatasetParser.validateQuantiles({ p: [NaN, 1], L: [0, 1] })).toThrow(
      /finite numbers/
    );
    expect(() => DatasetParser.validateQuantiles({ p: [0, 1], L: [Infinity, 1] })).toThrow(
      /finite numbers/
    );
    expect(() => DatasetParser.parseJson(JSON.stringify({ foo: "bar" }))).toThrow(
      /Unrecognized JSON structure/
    );
    expect(() => DatasetParser.parseJson("42")).toThrow(/Unrecognized JSON structure/);

    expect(() => DatasetParser.validateQuantiles({ p: [0, 0.5, 1], L: [0, 1] })).toThrow(
      /Length mismatch/
    );
    expect(() => DatasetParser.validateQuantiles({ p: [0], L: [0] })).toThrow(/at least 2 points/);
    expect(() =>
      DatasetParser.validateQuantiles({ p: [0, 0.5, 0.8, 1], L: [0, 0.3, 0.2, 1] })
    ).toThrow(/non-decreasing/);
  });

  it("validates UI economic parameters and flags out-of-range poverty lines", () => {
    const validParams = validateEconomicParameters(25000, 10000, 0.8);
    expect(validParams.isValid).toBe(true);
    expect(validParams.povertyLineWarning).toBeNull();

    const highPoverty = validateEconomicParameters(10000, 60000, 0.8);
    expect(highPoverty.isValid).toBe(true);
    expect(highPoverty.povertyLineWarning).toContain("exceeds 500%");

    const lowPoverty = validateEconomicParameters(10000, 200, 0.8);
    expect(lowPoverty.isValid).toBe(true);
    expect(lowPoverty.povertyLineWarning).toContain("less than 5%");

    const invalidParams = validateEconomicParameters(-100, 0, 0.99);
    expect(invalidParams.isValid).toBe(false);
    expect(invalidParams.meanIncomeError).not.toBeNull();
    expect(invalidParams.povertyLineError).not.toBeNull();
    expect(invalidParams.spliceError).not.toBeNull();
  });

  it("auto-repairs malformed quantile grids into valid Lorenz knots", () => {
    const fallbackGrid = autoRepairQuantiles([{ populationShare: 0, incomeShare: 0 }]);
    expect(fallbackGrid).toHaveLength(3);
    expect(validateQuantilePoints(fallbackGrid).isValid).toBe(true);

    const brokenGrid = [
      { populationShare: 0.1, incomeShare: 0.2 },
      { populationShare: 0.6, incomeShare: 0.7 },
      { populationShare: 0.3, incomeShare: 0.15 },
      { populationShare: 0.3, incomeShare: 0.1 },
      { populationShare: 0.9, incomeShare: 0.9 }
    ];
    const repaired = autoRepairQuantiles(brokenGrid);
    const report = validateQuantilePoints(repaired);
    expect(report.isValid).toBe(true);
  });

  it("parses income-bracket tables with closed and open-ended top brackets", () => {
    const bracketCsv = [
      "lower,upper,count,mean",
      "0,10000,40,6000",
      "10000,25000,40,17000",
      "25000,Inf,20,50000",
      "short_row"
    ].join("\n");
    const parsed = DatasetParser.parseBracketTable(bracketCsv, { name: "Brackets" });
    expect(parsed.p).toHaveLength(4);
    expect(parsed.L[3]).toBe(1);
    expect(parsed.bracketCutoffs).toEqual([0, 10000, 25000, Infinity]);
    expect(parsed.meanIncome).toBeCloseTo(19200, 4);

    // 3-column closed brackets using midpoint means
    const midpointCsv = "0,10000,50\n10000,30000,50";
    const midParsed = DatasetParser.parseBracketTable(midpointCsv);
    expect(midParsed.meanIncome).toBeCloseTo(12500, 4);

    // Error paths
    expect(() => DatasetParser.parseBracketTable("0,10000,50")).toThrow(/at least two/);
    expect(() => DatasetParser.parseBracketTable("0,10000,50\nshort")).toThrow(/Insufficient/);
    expect(() => DatasetParser.parseBracketTable("10000,5000,50\n20000,30000,50")).toThrow(
      /Invalid bracket bounds/
    );
    expect(() => DatasetParser.parseBracketTable("0,10000,0\n10000,20000,50")).toThrow(
      /Invalid bracket count/
    );
    expect(() => DatasetParser.parseBracketTable("0,10000,50,-5\n10000,20000,50,15000")).toThrow(
      /Invalid bracket mean/
    );
    expect(() => DatasetParser.parseBracketTable("0,10000,50\n10000,+,50")).toThrow(
      /Open-ended bracket/
    );
    expect(() => DatasetParser.parseBracketTable("10000,20000,50\n5000,15000,50")).toThrow(
      /non-decreasing/
    );
    // Zero total income corner
    const zeroIncome = DatasetParser.parseBracketTable("0,0,50\n0,0,50");
    expect(zeroIncome.L[2]).toBe(1);
  });

  it("parses World Bank WDI indicator rows and D1..D10 / Q1..Q5 share tables", () => {
    const wbCsv = [
      "SI.DST.FRST.10,3.6",
      "SI.DST.FRST.20,9.1",
      "SI.DST.02ND.20,14.3",
      "SI.DST.03RD.20,17.9",
      "SI.DST.04TH.20,22.9",
      "SI.DST.05TH.20,35.8",
      "SI.DST.10TH.10,21.6",
      "ignored"
    ].join("\n");
    const norway = DatasetParser.parseWorldBankCsv(wbCsv, { name: "Norway WB" });
    expect(norway.p).toEqual([0, 0.1, 0.2, 0.4, 0.6, 0.8, 0.9, 1]);
    expect(norway.L[1]).toBeCloseTo(0.036, 6);
    expect(norway.L[6]).toBeCloseTo(0.784, 6);

    const qOnlyCsv = "Q1,0.10\nQ2,0.15\nQ3,0.19\nQ4,0.23\nQ5,0.33";
    const qOnly = DatasetParser.parseWorldBankCsv(qOnlyCsv);
    expect(qOnly.p).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);

    const dCsv = "D1,2\nD2,4\nD3,5\nD4,6\nD5,7\nD6,9\nD7,11\nD8,13\nD9,17\nD10,26";
    const dec = DatasetParser.parseWorldBankCsv(dCsv);
    expect(dec.p).toHaveLength(11);
    expect(dec.L[10]).toBe(1);

    const dUnitCsv =
      "D1,0.02\nD2,0.04\nD3,0.05\nD4,0.06\nD5,0.07\nD6,0.09\nD7,0.11\nD8,0.13\nD9,0.17\nD10,0.26";
    const decUnit = DatasetParser.parseWorldBankCsv(dUnitCsv);
    expect(decUnit.L[1]).toBeCloseTo(0.02, 6);

    expect(() => DatasetParser.parseWorldBankCsv("FOO,1\nBAR,2")).toThrow(/Unrecognized/);
  });
});
