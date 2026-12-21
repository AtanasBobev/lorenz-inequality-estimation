import * as esbuild from "esbuild";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

function shortHash(filePath) {
  const bytes = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8);
}

async function main() {
  const outDir = path.resolve("demo/app");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const legacyBundle = path.resolve("demo/app.js");
  if (fs.existsSync(legacyBundle)) {
    fs.rmSync(legacyBundle, { force: true });
  }

  const jsOut = path.join(outDir, "bundle.js");
  const cssOut = path.join(outDir, "bundle.css");

  await Promise.all([
    esbuild.build({
      entryPoints: ["demo/src/main.ts"],
      bundle: true,
      format: "iife",
      minify: true,
      target: "es2022",
      outfile: jsOut
    }),
    esbuild.build({
      entryPoints: ["demo/style.css"],
      bundle: true,
      minify: true,
      outfile: cssOut
    })
  ]);

  const jsHash = shortHash(jsOut);
  const cssHash = shortHash(cssOut);

  const indexPath = path.resolve("demo/index.html");
  const html = fs.readFileSync(indexPath, "utf8").replace(/\r\n/g, "\n");
  const cssPattern =
    /<link rel="stylesheet" href="(?:\.\/style\.css|\.\/app\/bundle\.css(?:\?v=[a-f0-9]+)?)"\s*\/>/;
  const scriptPattern = /(?:^[ \t]*<script src="\.\/app[^"]*"><\/script>\n?)+/m;

  const updatedHtml = html
    .replace(cssPattern, `<link rel="stylesheet" href="./app/bundle.css?v=${cssHash}" />`)
    .replace(scriptPattern, `    <script src="./app/bundle.js?v=${jsHash}"></script>\n`);

  fs.writeFileSync(indexPath, updatedHtml, "utf8");
}

main();
