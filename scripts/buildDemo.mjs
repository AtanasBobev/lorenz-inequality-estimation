import * as esbuild from "esbuild";
import * as fs from "node:fs";
import * as path from "node:path";

const MAX_LINES = 250;
const TARGET_PACK_LINES = 215;

function slugifyModuleName(headerLine) {
  const withoutPrefix = headerLine.replace(/^\/\/\s*/, "");
  const withoutExt = withoutPrefix.replace(/\.[tj]s$/, "");
  const leaf = withoutExt.split("/").pop();
  const kebab = leaf.replace(/([a-z0-9])([A-Z])/g, "$1-$2");
  return kebab.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase();
}

function trimTrailingEmpty(lines) {
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
}

function splitBundleIntoModules(rawText) {
  const allLines = rawText.replace(/\r\n/g, "\n").split("\n");
  trimTrailingEmpty(allLines);

  const startIdx = allLines.findIndex((line) => line.trim() === "(() => {");
  const endIdx = allLines.length - 1;
  if (startIdx < 0 || allLines[endIdx].trim() !== "})();") {
    throw new Error("Unexpected esbuild IIFE wrapper format.");
  }

  const sliced = allLines.slice(startIdx + 1, endIdx);
  const bodyLines = sliced.map((line) => (line.startsWith("  ") ? line.slice(2) : line));

  const modules = [];
  let current = null;
  for (const line of bodyLines) {
    if (/^\/\/ (src|demo)\//.test(line)) {
      if (current) {
        trimTrailingEmpty(current.lines);
        modules.push(current);
      }
      current = { header: line, lines: [line] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) {
    trimTrailingEmpty(current.lines);
    modules.push(current);
  }

  if (modules.length === 0) {
    throw new Error("No module sections found in esbuild output.");
  }

  const lastMod = modules[modules.length - 1];
  const indentedBody = lastMod.lines.slice(1).map((line) => (line ? `  ${line}` : ""));
  lastMod.lines = [lastMod.header, "(() => {", ...indentedBody, "})();"];

  for (const mod of modules) {
    if (mod.lines.length + 2 > MAX_LINES) {
      mod.lines = mod.lines.filter((line) => line.trim() !== "");
    }
  }

  const chunks = [];
  let bucket = null;
  for (const mod of modules) {
    if (!bucket) {
      bucket = { slug: slugifyModuleName(mod.header), lines: [...mod.lines] };
      continue;
    }
    const candidateLen = bucket.lines.length + 1 + mod.lines.length;
    if (candidateLen + 2 <= TARGET_PACK_LINES) {
      bucket.lines.push("", ...mod.lines);
    } else {
      chunks.push(bucket);
      bucket = { slug: slugifyModuleName(mod.header), lines: [...mod.lines] };
    }
  }
  if (bucket) {
    chunks.push(bucket);
  }

  return chunks.map((chunk, idx) => {
    const prefix = String(idx + 1).padStart(2, "0");
    const fileName = `${prefix}-${chunk.slug}.js`;
    const content = `"use strict";\n${chunk.lines.join("\n")}\n`;
    const lineCount = content.split("\n").length - 1;
    if (lineCount > MAX_LINES) {
      throw new Error(`Chunk ${fileName} has ${lineCount} lines, exceeding ${MAX_LINES}.`);
    }
    return { fileName, content, lineCount };
  });
}

async function main() {
  const result = await esbuild.build({
    entryPoints: ["demo/src/main.ts"],
    bundle: true,
    format: "iife",
    target: "es2022",
    write: false
  });

  const rawText = result.outputFiles[0].text;
  const chunks = splitBundleIntoModules(rawText);

  const outDir = path.resolve("demo/app");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const legacyBundle = path.resolve("demo/app.js");
  if (fs.existsSync(legacyBundle)) {
    fs.rmSync(legacyBundle, { force: true });
  }

  for (const chunk of chunks) {
    fs.writeFileSync(path.join(outDir, chunk.fileName), chunk.content, "utf8");
  }

  const indexPath = path.resolve("demo/index.html");
  const html = fs.readFileSync(indexPath, "utf8").replace(/\r\n/g, "\n");
  const tagList = chunks.map((chunk) => `    <script src="./app/${chunk.fileName}"></script>`);
  const scriptTags = tagList.join("\n");
  const scriptPattern = /(?:^[ \t]*<script src="\.\/app[^"]*"><\/script>\n?)+/m;
  const updatedHtml = html.replace(scriptPattern, `${scriptTags}\n`);
  fs.writeFileSync(indexPath, updatedHtml, "utf8");
}

main();
