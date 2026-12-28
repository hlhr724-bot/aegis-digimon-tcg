import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { buildActionExamples } from "./lib/custom-cards/buildActionExamples.mjs";
import { buildScriptGrammar } from "./lib/custom-cards/buildScriptGrammar.mjs";
import { readIrTypeFamilies } from "./lib/custom-cards/readIrTypeFamilies.mjs";
import { writeAtomically } from "./sync-effects-from-card-modules.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SHARED = join(ROOT, "packages/shared/src");
const EFFECTS_PATH = join(SHARED, "effects/effects.json");
const TYPES_PATH = join(SHARED, "effects/ir");
const OUTPUT_PATH = join(SHARED, "customCards/script");
const FORMAT_TIMEOUT_MS = 30_000;

export function buildScriptFiles({ effects = JSON.parse(readFileSync(EFFECTS_PATH, "utf8")) } = {}) {
  const actions = [];
  const { grammar, undeclared } = buildScriptGrammar({
    effects,
    types: readIrTypeFamilies(TYPES_PATH),
    onAction: (entry) => actions.push(entry),
  });
  const examples = buildActionExamples({ actions, builtInReferences: grammar.builtInReferences });
  return { files: { "grammar.json": grammar, "actionExamples.json": examples }, undeclared };
}

export function findStaleFiles(files) {
  return Object.entries(files)
    .filter(([name, contents]) => {
      const path = join(OUTPUT_PATH, name);
      return !existsSync(path) || !isDeepStrictEqual(JSON.parse(readFileSync(path, "utf8")), contents);
    })
    .map(([name]) => name);
}

function formatJson(contents) {
  const result = spawnSync("pnpm", ["exec", "oxfmt", "--stdin-filepath=grammar.json", "--threads=1"], {
    cwd: ROOT,
    encoding: "utf8",
    input: JSON.stringify(contents),
    maxBuffer: 32 * 1024 * 1024,
    timeout: FORMAT_TIMEOUT_MS,
  });
  if (result.status !== 0) {
    throw new Error(`oxfmt failed:\n${result.error?.message ?? result.stderr}`);
  }
  return result.stdout;
}

function main() {
  const options = process.argv.slice(2).filter((argument) => argument !== "--");
  const unknown = options.find((argument) => argument !== "--check");
  if (unknown !== undefined) {
    throw new Error(`Unknown argument: ${unknown}\n\nUsage: node tools/custom-card-script-grammar.mjs [--check]`);
  }
  const { files, undeclared } = buildScriptFiles();
  const stale = findStaleFiles(files);
  if (options.includes("--check") && stale.length > 0) {
    throw new Error(
      `Custom card script files are stale: ${stale.join(", ")}. Run: node tools/custom-card-script-grammar.mjs`,
    );
  }
  for (const name of stale) {
    writeAtomically(join(OUTPUT_PATH, name), formatJson(files[name]));
    console.log(`Wrote ${relative(ROOT, join(OUTPUT_PATH, name))}.`);
  }
  if (stale.length === 0) {
    console.log("Custom card script files are current.");
  }
  if (undeclared.length > 0) {
    console.log(`${undeclared.length} official properties are missing from the IR types:\n${undeclared.join("\n")}`);
  }
}

const invokedPath = process.argv[1] ? fileURLToPath(pathToFileURL(process.argv[1])) : undefined;
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
