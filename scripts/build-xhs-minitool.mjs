import { execFileSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = new URL("../minitool/", import.meta.url);
const output = new URL("../dist/xhs-minitool/", import.meta.url);
const archive = new URL("../dist/gridfox-xhs-minitool.zip", import.meta.url);
await mkdir(output, { recursive: true });
await Promise.all(["index.html", "style.css"].map((name) => cp(new URL(name, source), new URL(name, output))));
execFileSync("node_modules/.bin/esbuild", [
  "minitool/app.js", "--bundle", "--format=iife", "--target=es2017,chrome61",
  "--minify", "--outfile=" + fileURLToPath(new URL("app.js", output)),
], { cwd: root, stdio: "inherit" });
await rm(archive, { force: true });
execFileSync("zip", ["-q", fileURLToPath(archive), "index.html", "app.js", "style.css"], {
  cwd: fileURLToPath(output),
});
console.log(fileURLToPath(archive));
