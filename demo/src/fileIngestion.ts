import { DatasetParser, QuantileDataset } from "../../src/index.js";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export interface FileIngestionResult {
  success: boolean;
  dataset?: QuantileDataset;
  errorMessage?: string;
}

export function parseRawContent(
  text: string,
  fileName: string,
  meanIncome: number
): FileIngestionResult {
  try {
    const trimmed = text.trim();
    if (!trimmed) {
      return { success: false, errorMessage: "Input content is empty." };
    }

    const fallbackMean = Number.isFinite(meanIncome) && meanIncome > 0 ? meanIncome : 10000;
    let parsed;
    if (fileName.endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      parsed = DatasetParser.parseJson(trimmed, { name: fileName });
    } else {
      try {
        parsed = DatasetParser.parseDelimited(trimmed, { name: fileName });
      } catch (delimErr: unknown) {
        const upper = trimmed.toUpperCase();
        if (upper.includes("SI.DST.") || /\bQ1\b/.test(upper) || /\bD1\b/.test(upper)) {
          parsed = DatasetParser.parseWorldBankCsv(trimmed, { name: fileName });
        } else {
          const firstDataLine =
            trimmed
              .split(/\r?\n/)
              .map((l) => l.trim())
              .find((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("//")) ?? "";
          if (firstDataLine.split(/[,;\t]/).length >= 3) {
            parsed = DatasetParser.parseBracketTable(trimmed, { name: fileName });
          } else {
            throw delimErr;
          }
        }
      }
    }

    const dataset = DatasetParser.toQuantileDataset(parsed, fallbackMean);
    return { success: true, dataset };
  } catch (err: unknown) {
    return {
      success: false,
      errorMessage: err instanceof Error ? err.message : "Failed to parse quantile data."
    };
  }
}

export function setupFileInput(
  fileInput: HTMLInputElement | null,
  getMeanIncome: () => number,
  onResult: (result: FileIngestionResult) => void
): void {
  if (!fileInput) return;

  fileInput.addEventListener("change", (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      const file = target.files[0];
      if (file.size > MAX_UPLOAD_BYTES) {
        onResult({
          success: false,
          errorMessage: `File ${file.name} exceeds the 2 MB limit.`
        });
        target.value = "";
        return;
      }

      const reader = new FileReader();

      reader.onload = (ev: ProgressEvent<FileReader>) => {
        const text = String(ev.target?.result ?? "");
        const res = parseRawContent(text, file.name, getMeanIncome());
        onResult(res);
        // Reset file input so user can re-upload same file after edits
        target.value = "";
      };

      reader.onerror = () => {
        onResult({
          success: false,
          errorMessage: `Failed to read file ${file.name}.`
        });
        target.value = "";
      };

      reader.readAsText(file);
    }
  });
}
