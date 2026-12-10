import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const KEY = /CG-[A-Za-z0-9]{16,}/g;
const HEADER_VAL = /x-cg-(?:pro|demo)-api-key["'\s:=]+[A-Za-z0-9_-]{8,}/gi;

const allowed = new Set([".env.example"]);

function gitFiles() {
  try {
    const out = execSync("git ls-files", { cwd: root, encoding: "utf8" });
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    return [];
  }
}

function untrackedButNotIgnored() {
  try {
    const out = execSync("git ls-files --others --exclude-standard", { cwd: root, encoding: "utf8" });
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    return [];
  }
}

let failed = false;
const files = [...new Set([...gitFiles(), ...untrackedButNotIgnored()])];

if (existsSync(join(root, ".env"))) {
  try {
    const ignored = execSync("git check-ignore -v .env", { cwd: root, encoding: "utf8" });
    if (!ignored.includes(".env")) {
      console.error("FAIL: .env exists but is not ignored");
      failed = true;
    }
  } catch {
    console.error("FAIL: .env is not ignored by git");
    failed = true;
  }
}

for (const file of files) {
  if (file === ".env" || file.startsWith(".env.") && file !== ".env.example") {
    console.error(`FAIL: env file is tracked or unignored: ${file}`);
    failed = true;
    continue;
  }
  if (allowed.has(file) || file.includes("node_modules") || file.endsWith(".png")) continue;
  let text;
  try {
    text = readFileSync(join(root, file), "utf8");
  } catch {
    continue;
  }
  if (KEY.test(text) || HEADER_VAL.test(text)) {
    console.error(`FAIL: possible CoinGecko key in ${file}`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log("secrets check ok (.env ignored, no CG- keys in tracked files)");
