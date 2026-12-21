import * as esbuild from "esbuild";
import * as fs from "node:fs";
import * as path from "node:path";

async function main() {
  const outDir = path.resolve("demo/app");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const legacyBundle = path.resolve("demo/app.js");
  if (fs.existsSync(legacyBundle)) {
    fs.rmSync(legacyBundle, { force: true });
  }

  await esbuild.build({
    entryPoints: ["demo/src/main.ts"],
    bundle: true,
    format: "iife",
    minify: true,
    target: "es2022",
    outfile: path.join(outDir, "bundle.js")
  });

  const indexPath = path.resolve("demo/index.html");
  const html = fs.readFileSync(indexPath, "utf8").replace(/\r\n/g, "\n");
  const scriptPattern = /(?:^[ \t]*<script src="\.\/app[^"]*"><\/script>\n?)+/m;
  const updatedHtml = html.replace(scriptPattern, '    <script src="./app/bundle.js"></script>\n');
  fs.writeFileSync(indexPath, updatedHtml, "utf8");
}

main();
