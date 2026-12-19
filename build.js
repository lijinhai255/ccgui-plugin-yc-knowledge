import { build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

await build({
  entryPoints: ["main.jsx"], outfile: "dist/main.js", format: "esm",
  jsxFactory: "h", jsxFragment: "Fragment", target: "es2022",
});
for (const name of ["manifest.json", "styles.css"]) copyFileSync(name, "dist/" + name);
const sums = ["main.js", "manifest.json", "styles.css"].map(name =>
  createHash("sha256").update(readFileSync("dist/" + name)).digest("hex") + "  " + name);
writeFileSync("dist/checksums.txt", sums.join("\n") + "\n");
