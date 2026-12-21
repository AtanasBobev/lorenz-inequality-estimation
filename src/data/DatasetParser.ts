import { QuantileDataset } from "../core/types.js";

export interface QuantileData {
  p: number[];
  L: number[];
  name?: string;
  meanIncome?: number;
}

export interface ParseOptions {
  assumeCumulative?: boolean;
  name?: string;
  meanIncome?: number;
}

export interface BracketDatasetResult extends QuantileData {
  bracketCutoffs: number[];
}

// Parse CSV, TSV, semicolon-delimited, or JSON quantile tables into validated Lorenz knots
export class DatasetParser {
  static parseDelimited(text: string, options: ParseOptions = {}): QuantileData {
    const nonEmptyLines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#") && !line.startsWith("//"));

    if (nonEmptyLines.length < 2) {
      throw new Error("Dataset must contain at least two data points.");
    }

    const firstLine = nonEmptyLines[0];
    const delimiter = this.detectDelimiter(firstLine);

    let startRowIndex = 0;
    const headerTokens = firstLine.split(delimiter).map((token) => token.trim().toLowerCase());
    const hasHeaderRow = headerTokens.some((token) => isNaN(parseFloat(token.replace("%", ""))));
    if (hasHeaderRow) {
      startRowIndex = 1;
    }

    const rawPopValues: number[] = [];
    const rawIncomeValues: number[] = [];

    for (let i = startRowIndex; i < nonEmptyLines.length; i++) {
      const line = nonEmptyLines[i];
      const tokens = line.split(delimiter).map((token) => token.trim());
      if (tokens.length < 2) continue;

      const popValue = this.parseNumericToken(tokens[0]);
      const incomeValue = this.parseNumericToken(tokens[1]);

      if (!Number.isFinite(popValue) || !Number.isFinite(incomeValue)) {
        throw new Error(`Invalid numerical value on line ${i + 1}: "${line}"`);
      }

      rawPopValues.push(popValue);
      rawIncomeValues.push(incomeValue);
    }

    if (rawPopValues.length < 2) {
      throw new Error("Insufficient valid data points parsed from input table.");
    }

    const normalizedPop = this.normalizeProportions(rawPopValues);
    let normalizedIncome = this.normalizeProportions(rawIncomeValues);

    const isCumulative = options.assumeCumulative ?? this.detectIfCumulative(normalizedIncome);

    // Census tables sometimes report marginal bracket shares instead of cumulative totals
    if (!isCumulative) {
      normalizedIncome = this.cumulativeSum(normalizedIncome);
    }

    const parsedData: QuantileData = {
      p: normalizedPop,
      L: normalizedIncome,
      name: options.name ?? "Custom Ingested Dataset",
      meanIncome: options.meanIncome
    };

    return this.validateQuantiles(parsedData);
  }

  static parseJson(jsonText: string, options: ParseOptions = {}): QuantileData {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error("Invalid JSON formatting in input string.");
    }

    if (Array.isArray(parsed)) {
      if (parsed.length < 2) {
        throw new Error("JSON array must contain at least two quantile objects.");
      }

      const p: number[] = [];
      const L: number[] = [];

      for (let i = 0; i < parsed.length; i++) {
        const rawItem = parsed[i];
        if (typeof rawItem !== "object" || rawItem === null) {
          throw new Error(`Invalid quantile object in JSON array at index ${i}`);
        }
        const item = rawItem as Record<string, unknown>;
        const pVal = Number(item.p ?? item.population);
        const lVal = Number(item.L ?? item.income);

        if (!Number.isFinite(pVal) || !Number.isFinite(lVal)) {
          throw new Error(`Invalid numerical properties in JSON item at index ${i}`);
        }
        p.push(pVal);
        L.push(lVal);
      }

      return this.parseDelimited(p.map((pv, idx) => `${pv},${L[idx]}`).join("\n"), options);
    }

    if (typeof parsed === "object" && parsed !== null) {
      const obj = parsed as Record<string, unknown>;
      const pArr = (obj.p ?? obj.population) as number[] | undefined;
      const lArr = (obj.L ?? obj.income) as number[] | undefined;

      if (Array.isArray(pArr) && Array.isArray(lArr) && pArr.length >= 2) {
        const name = typeof obj.name === "string" ? obj.name : options.name;
        if (
          obj.meanIncome !== undefined &&
          (typeof obj.meanIncome !== "number" ||
            !Number.isFinite(obj.meanIncome) ||
            obj.meanIncome <= 0)
        ) {
          throw new Error("JSON meanIncome must be a strictly positive finite number.");
        }
        const meanIncome = typeof obj.meanIncome === "number" ? obj.meanIncome : options.meanIncome;
        return this.parseDelimited(pArr.map((pv, idx) => `${pv},${lArr[idx]}`).join("\n"), {
          ...options,
          name,
          meanIncome
        });
      }

      // Check if wrapped in quantiles array: { quantiles: [{p, L}, ...] }
      const quantiles = obj.quantiles;
      if (Array.isArray(quantiles) && quantiles.length >= 2) {
        const name = typeof obj.name === "string" ? obj.name : options.name;
        const meanIncome = typeof obj.meanIncome === "number" ? obj.meanIncome : options.meanIncome;
        return this.parseJson(JSON.stringify(quantiles), { ...options, name, meanIncome });
      }
    }

    throw new Error(
      "Unrecognized JSON structure. Expected array of {p, L} objects or {p: [], L: []} object."
    );
  }

  static validateQuantiles(data: QuantileData): QuantileData {
    const p = [...data.p];
    const L = [...data.L];

    if (p.length !== L.length) {
      throw new Error(
        `Length mismatch: population has ${p.length} points, income has ${L.length}.`
      );
    }
    if (p.length < 2) {
      throw new Error("Quantile dataset must contain at least 2 points.");
    }

    // ensure (0, 0) anchor
    if (Math.abs(p[0]) > 1e-7 || Math.abs(L[0]) > 1e-7) {
      p.unshift(0.0);
      L.unshift(0.0);
    }

    // ensure (1, 1) anchor
    const lastIdx = p.length - 1;
    if (Math.abs(p[lastIdx] - 1.0) > 1e-7 || Math.abs(L[lastIdx] - 1.0) > 1e-7) {
      p.push(1.0);
      L.push(1.0);
    }

    // Verify finite numeric values, ordering, and economic invariants
    for (let i = 0; i < p.length; i++) {
      if (!Number.isFinite(p[i]) || !Number.isFinite(L[i])) {
        throw new Error(`Quantile values must be finite numbers at knot ${i}.`);
      }
      if (i === 0) continue;
      if (p[i] <= p[i - 1]) {
        throw new Error(
          `Population shares must strictly increase: knot ${i} (${p[i]}) <= knot ${i - 1} (${p[i - 1]}).`
        );
      }
      if (L[i] < L[i - 1] - 1e-7) {
        throw new Error(
          `Income shares must be non-decreasing: knot ${i} (${L[i]}) < knot ${i - 1} (${L[i - 1]}).`
        );
      }
      if (L[i] > p[i] + 1e-7) {
        throw new Error(
          `Lorenz curve violates sub-diagonal property at knot ${i}: income (${L[i]}) > population (${p[i]}).`
        );
      }
    }

    return {
      p,
      L,
      name: data.name,
      meanIncome: data.meanIncome
    };
  }

  static toQuantileDataset(data: QuantileData, defaultMeanIncome = 10000): QuantileDataset {
    const validated = this.validateQuantiles(data);
    const meanIncome = validated.meanIncome ?? defaultMeanIncome;

    return {
      meanIncome,
      points: validated.p.map((pv, i) => ({
        populationShare: pv,
        incomeShare: validated.L[i]
      }))
    };
  }

  static toCsv(data: QuantileData): string {
    const rows = ["population,income_share"];
    for (let i = 0; i < data.p.length; i++) {
      rows.push(`${data.p[i].toFixed(4)},${data.L[i].toFixed(6)}`);
    }
    return rows.join("\n");
  }

  static toJson(data: QuantileData): string {
    const list = data.p.map((pv, i) => ({
      p: Number(pv.toFixed(4)),
      L: Number(data.L[i].toFixed(6))
    }));
    return JSON.stringify(
      {
        name: data.name ?? "Lorenz Dataset",
        quantiles: list
      },
      null,
      2
    );
  }

  // Parse 3- or 4-column income-bracket CSV/TSV: lower,upper,count[,mean]
  // Upper bound may be Inf, Infinity, +, or empty for an open-ended top bracket.
  static parseBracketTable(text: string, options: ParseOptions = {}): BracketDatasetResult {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#") && !line.startsWith("//"));

    if (lines.length < 2) {
      throw new Error("Bracket table must contain at least two brackets.");
    }

    const delimiter = this.detectDelimiter(lines[0]);
    const headerTokens = lines[0].split(delimiter).map((t) => t.trim().toLowerCase());
    const startIdx = isNaN(parseFloat(headerTokens[0])) ? 1 : 0;

    const lowers: number[] = [];
    const uppers: number[] = [];
    const counts: number[] = [];
    const means: number[] = [];

    for (let i = startIdx; i < lines.length; i++) {
      const tokens = lines[i].split(delimiter).map((t) => t.trim());
      if (tokens.length < 3) continue;

      const lower = parseFloat(tokens[0]);
      const rawUpper = tokens[1].toLowerCase();
      const upper =
        rawUpper === "" || rawUpper === "+" || rawUpper === "inf" || rawUpper === "infinity"
          ? Number.POSITIVE_INFINITY
          : parseFloat(tokens[1]);
      const count = parseFloat(tokens[2]);

      if (!Number.isFinite(lower) || lower < 0 || Number.isNaN(upper) || upper < lower) {
        throw new Error(`Invalid bracket bounds on line ${i + 1}: "${lines[i]}"`);
      }
      if (!Number.isFinite(count) || count <= 0) {
        throw new Error(`Invalid bracket count on line ${i + 1}: "${lines[i]}"`);
      }

      let bracketMean: number;
      if (tokens.length >= 4 && tokens[3] !== "") {
        bracketMean = parseFloat(tokens[3]);
        if (!Number.isFinite(bracketMean) || bracketMean < 0) {
          throw new Error(`Invalid bracket mean on line ${i + 1}: "${lines[i]}"`);
        }
      } else if (Number.isFinite(upper)) {
        bracketMean = 0.5 * (lower + upper);
      } else {
        throw new Error(`Open-ended bracket on line ${i + 1} requires an explicit mean income.`);
      }

      lowers.push(lower);
      uppers.push(upper);
      counts.push(count);
      means.push(bracketMean);
    }

    if (lowers.length < 2) {
      throw new Error("Insufficient valid brackets parsed from input table.");
    }

    for (let i = 1; i < lowers.length; i++) {
      if (lowers[i] < lowers[i - 1]) {
        throw new Error(`Bracket lower bounds must be non-decreasing at bracket ${i + 1}.`);
      }
    }

    const totalCount = counts.reduce((acc, c) => acc + c, 0);
    const totalIncome = counts.reduce((acc, c, i) => acc + c * means[i], 0);
    const meanIncome = totalIncome / totalCount;

    const p: number[] = [0];
    const L: number[] = [0];
    const bracketCutoffs: number[] = [lowers[0]];
    let cumCount = 0;
    let cumIncome = 0;

    for (let i = 0; i < lowers.length; i++) {
      cumCount += counts[i];
      cumIncome += counts[i] * means[i];
      p.push(cumCount / totalCount);
      L.push(totalIncome > 0 ? cumIncome / totalIncome : 0);
      bracketCutoffs.push(uppers[i]);
    }
    p[p.length - 1] = 1;
    L[L.length - 1] = 1;

    const validated = this.validateQuantiles({
      p,
      L,
      name: options.name ?? "Income Bracket Dataset",
      meanIncome: options.meanIncome ?? meanIncome
    });

    return { ...validated, bracketCutoffs };
  }

  // Parse World Bank WDI indicator rows (SI.DST.*) or labeled D1..D10 / Q1..Q5 share tables
  static parseWorldBankCsv(text: string, options: ParseOptions = {}): QuantileData {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));

    const values = new Map<string, number>();
    for (const line of lines) {
      const delimiter = this.detectDelimiter(line);
      const tokens = line.split(delimiter).map((t) => t.trim().replace(/^"|"$/g, ""));
      if (tokens.length < 2) continue;
      const key = tokens[0].toUpperCase();
      const rawVal = this.parseNumericToken(tokens[1]);
      if (!Number.isNaN(rawVal)) {
        values.set(key, rawVal);
      }
    }

    const qKeys = [
      ["SI.DST.FRST.20", "Q1"],
      ["SI.DST.02ND.20", "Q2"],
      ["SI.DST.03RD.20", "Q3"],
      ["SI.DST.04TH.20", "Q4"],
      ["SI.DST.05TH.20", "Q5"]
    ];
    const dKeys = Array.from({ length: 10 }, (_, idx) => `D${idx + 1}`);

    const readKey = (candidates: string[]): number | undefined => {
      for (const c of candidates) {
        if (values.has(c)) return values.get(c);
      }
      return undefined;
    };

    const rawP: number[] = [];
    const rawS: number[] = [];

    if (dKeys.every((k) => values.has(k))) {
      for (let i = 0; i < 10; i++) {
        rawP.push((i + 1) / 10);
        rawS.push(values.get(dKeys[i])!);
      }
    } else if (qKeys.every((group) => readKey(group) !== undefined)) {
      const d1 = values.get("SI.DST.FRST.10") ?? values.get("D1");
      const d10 = values.get("SI.DST.10TH.10") ?? values.get("D10");
      const qVals = qKeys.map((g) => readKey(g)!);
      const scale = qVals.reduce((a, b) => a + b, 0) > 1.5 ? 100 : 1;
      const normQ = qVals.map((v) => v / scale);

      if (d1 !== undefined) {
        rawP.push(0.1);
        rawS.push(d1 / scale);
      }
      rawP.push(0.2, 0.4, 0.6, 0.8);
      rawS.push(
        normQ[0],
        normQ[0] + normQ[1],
        normQ[0] + normQ[1] + normQ[2],
        normQ[0] + normQ[1] + normQ[2] + normQ[3]
      );
      if (d10 !== undefined) {
        rawP.push(0.9);
        rawS.push(1 - d10 / scale);
      }
      rawP.push(1.0);
      rawS.push(1.0);
      return this.validateQuantiles({
        p: rawP,
        L: rawS,
        name: options.name ?? "World Bank Distribution",
        meanIncome: options.meanIncome
      });
    } else {
      throw new Error(
        "Unrecognized World Bank or quantile share table. Expected SI.DST.* indicators, Q1..Q5, or D1..D10."
      );
    }

    const scale = rawS.reduce((a, b) => a + b, 0) > 1.5 ? 100 : 1;
    const cumL = this.cumulativeSum(rawS.map((v) => v / scale));
    cumL[cumL.length - 1] = 1;

    return this.validateQuantiles({
      p: rawP,
      L: cumL,
      name: options.name ?? "World Bank Distribution",
      meanIncome: options.meanIncome
    });
  }

  private static detectDelimiter(line: string): string {
    if (line.includes("\t")) return "\t";
    if (line.includes(";")) return ";";
    return ",";
  }

  private static parseNumericToken(token: string): number {
    const clean = token.replace("%", "").trim();
    const val = parseFloat(clean);
    if (token.includes("%")) {
      return val / 100;
    }
    return val;
  }

  private static normalizeProportions(arr: number[]): number[] {
    const maxVal = Math.max(...arr);
    if (maxVal > 1.05 && maxVal <= 100.5) {
      return arr.map((v) => v / 100);
    }
    return [...arr];
  }

  private static detectIfCumulative(arr: number[]): boolean {
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] < arr[i - 1] - 1e-7) {
        return false;
      }
    }
    return true;
  }

  private static cumulativeSum(arr: number[]): number[] {
    const total = arr.reduce((acc, v) => acc + v, 0);
    const scale = total > 0.8 && total < 1.2 ? total : 1.0;

    const result: number[] = [];
    let running = 0;
    for (let i = 0; i < arr.length; i++) {
      running += arr[i] / scale;
      result.push(Math.min(1.0, running));
    }
    return result;
  }
}
