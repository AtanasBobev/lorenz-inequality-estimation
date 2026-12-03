"use strict";
// demo/src/fileIngestion.ts
function parseRawContent(text, fileName, meanIncome) {
  try {
    const trimmed = text.trim();
    if (!trimmed) {
      return { success: false, errorMessage: "Input content is empty." };
    }
    let parsed;
    if (fileName.endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      parsed = DatasetParser.parseJson(trimmed, { name: fileName });
    } else {
      parsed = DatasetParser.parseDelimited(trimmed, { name: fileName });
    }
    const dataset = DatasetParser.toQuantileDataset(parsed, meanIncome || 1e4);
    return { success: true, dataset };
  } catch (err) {
    return {
      success: false,
      errorMessage: err instanceof Error ? err.message : "Failed to parse quantile data."
    };
  }
}
function setupFileInput(fileInput, getMeanIncome, onResult) {
  if (!fileInput) return;
  fileInput.addEventListener("change", (e) => {
    const target = e.target;
    if (target.files && target.files.length > 0) {
      const file = target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result;
        const res = parseRawContent(text, file.name, getMeanIncome());
        onResult(res);
        target.value = "";
      };
      reader.onerror = () => {
        onResult({
          success: false,
          errorMessage: `Failed to read file ${file.name}.`
        });
      };
      reader.readAsText(file);
    }
  });
}
