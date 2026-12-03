"use strict";
// src/data/DatasetParser.ts
var DatasetParser = class {
  static parseDelimited(text, options = {}) {
    const nonEmptyLines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith("#") && !line.startsWith("//"));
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
    const rawPopValues = [];
    const rawIncomeValues = [];
    for (let i = startRowIndex; i < nonEmptyLines.length; i++) {
      const line = nonEmptyLines[i];
      const tokens = line.split(delimiter).map((token) => token.trim());
      if (tokens.length < 2) continue;
      const popValue = this.parseNumericToken(tokens[0]);
      const incomeValue = this.parseNumericToken(tokens[1]);
      if (isNaN(popValue) || isNaN(incomeValue)) {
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
    if (!isCumulative) {
      normalizedIncome = this.cumulativeSum(normalizedIncome);
    }
    const parsedData = {
      p: normalizedPop,
      L: normalizedIncome,
      name: options.name ?? "Custom Ingested Dataset",
      meanIncome: options.meanIncome
    };
    return this.validateQuantiles(parsedData);
  }
  static parseJson(jsonText, options = {}) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error("Invalid JSON formatting in input string.");
    }
    if (Array.isArray(parsed)) {
      if (parsed.length < 2) {
        throw new Error("JSON array must contain at least two quantile objects.");
      }
      const p = [];
      const L = [];
      for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i];
        const pVal = Number(item.p ?? item.population);
        const lVal = Number(item.L ?? item.income);
        if (isNaN(pVal) || isNaN(lVal)) {
          throw new Error(`Invalid numerical properties in JSON item at index ${i}`);
        }
        p.push(pVal);
        L.push(lVal);
      }
      return this.parseDelimited(p.map((pv, idx) => `${pv},${L[idx]}`).join("\n"), options);
    }
    if (typeof parsed === "object" && parsed !== null) {
      const obj = parsed;
      const pArr = obj.p ?? obj.population;
      const lArr = obj.L ?? obj.income;
      if (Array.isArray(pArr) && Array.isArray(lArr) && pArr.length >= 2) {
        const name = typeof obj.name === "string" ? obj.name : options.name;
        const meanIncome = typeof obj.meanIncome === "number" ? obj.meanIncome : options.meanIncome;
        return this.parseDelimited(pArr.map((pv, idx) => `${pv},${lArr[idx]}`).join("\n"), {
          ...options,
          name,
          meanIncome
        });
      }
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
  static validateQuantiles(data) {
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
    if (Math.abs(p[0]) > 1e-7 || Math.abs(L[0]) > 1e-7) {
      p.unshift(0);
      L.unshift(0);
    }
    const lastIdx = p.length - 1;
    if (Math.abs(p[lastIdx] - 1) > 1e-7 || Math.abs(L[lastIdx] - 1) > 1e-7) {
      p.push(1);
      L.push(1);
    }
    for (let i = 1; i < p.length; i++) {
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
  static toQuantileDataset(data, defaultMeanIncome = 1e4) {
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
  static toCsv(data) {
    const rows = ["population,income_share"];
    for (let i = 0; i < data.p.length; i++) {
      rows.push(`${data.p[i].toFixed(4)},${data.L[i].toFixed(6)}`);
    }
    return rows.join("\n");
  }
  static toJson(data) {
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
  static detectDelimiter(line) {
    if (line.includes("	")) return "	";
    if (line.includes(";")) return ";";
    return ",";
  }
  static parseNumericToken(token) {
    const clean = token.replace("%", "").trim();
    const val = parseFloat(clean);
    if (token.includes("%")) {
      return val / 100;
    }
    return val;
  }
  static normalizeProportions(arr) {
    const maxVal = Math.max(...arr);
    if (maxVal > 1.05 && maxVal <= 100.5) {
      return arr.map((v) => v / 100);
    }
    return [...arr];
  }
  static detectIfCumulative(arr) {
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] < arr[i - 1] - 1e-7) {
        return false;
      }
    }
    return true;
  }
  static cumulativeSum(arr) {
    const total = arr.reduce((acc, v) => acc + v, 0);
    const scale = total > 0.8 && total < 1.2 ? total : 1;
    const result = [];
    let running = 0;
    for (let i = 0; i < arr.length; i++) {
      running += arr[i] / scale;
      result.push(Math.min(1, running));
    }
    return result;
  }
};
