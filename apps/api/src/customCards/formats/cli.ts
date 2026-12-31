import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { checkOfficialFormats } from "#api/customCards/formats/checkOfficialFormats";
import { FormatSupport } from "#api/customCards/formats/FormatCheck";
import { summarizeFormats } from "#api/customCards/formats/summarizeFormats";

const usage = `pnpm --filter @aegis/api card-formats [--support <level>] [--json <file>]

  List the text formats printed on official cards and say which ones the custom card editor reads.
  --support  list the formats of one level: ${Object.values(FormatSupport)
    .map(({ value }) => value)
    .join(", ")}
  --json     write every format with its official text, script and variations to a file`;

const { values: options } = parseArgs({
  options: { support: { type: "string" }, json: { type: "string" }, help: { type: "boolean" } },
});

if (options.help) {
  process.stdout.write(`${usage}\n`);
} else {
  const checks = await checkOfficialFormats({ part: 1, parts: 1 });
  const { formats, understood, withValues, varied, variations, faithful } = summarizeFormats(checks);
  const listed = checks
    .filter(({ support }) => support === options.support)
    .sort((first, second) => second.cardIds.length - first.cardIds.length)
    .map(({ cardIds, section, text }) => `${cardIds.length}\t${cardIds[0]}\t${section}\t${text.replace(/\s+/g, " ")}`);
  const lines = [
    ...listed,
    `${formats} formats, ${understood} understood`,
    `${withValues} understood formats have names, numbers or colors to change, ${varied} accept two variations`,
    `${variations} variations tried, ${faithful} match the official script value by value`,
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
  if (options.json) {
    writeFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), options.json), JSON.stringify(checks, null, 2));
  }
}
