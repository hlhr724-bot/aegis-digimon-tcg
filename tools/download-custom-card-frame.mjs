import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PAGE_URL = "https://digi-viz.com/card-creator/";
const OUTPUT_DIRECTORY = fileURLToPath(new URL("../apps/web/public/custom-cards/frame/", import.meta.url));
const CANVAS_WIDTH = 2977;
const WORKING_WIDTH = 1000;
const COLORS = ["red", "blue", "yellow", "green", "purple", "black", "white"];

const hosted = (name, source, placedWidth) => ({ name, source, placedWidth });
const embedded = (name, size, index) => ({ name, size, index });

const LAYERS = [
  hosted("background-digimon", "background_digimon_evo"),
  hosted("background-digimon-no-cost", "background_digimon_evo_nocost"),
  hosted("background-digimon-tall", "background_digimon"),
  hosted("background-digimon-tall-no-cost", "background_digimon_nocost"),
  hosted("background-egg", "background_egg"),
  hosted("background-tamer", "background_tamer"),
  hosted("background-tamer-no-cost", "background_tamer_nocost"),
  embedded("background-option", "744x1040", 0),
  hosted("background-option-no-cost", "background_option_nocost"),
  hosted("background-dual", "background_dual"),
  hosted("outline-option", "outline-option", 2717),
  hosted("outline-option-no-cost", "outline-option-nocost", 2717),
  hosted("cost-play", "cost"),
  hosted("cost-egg", "cost-egg"),
  hosted("cost-use", "cost-option"),
  hosted("cost-dual", "cost-dual"),
  hosted("ace-bar", "ace-blank", 2749),
  hosted("ace-logo", "ACE", 364),
  hosted("evo-ring", "evolution_plain"),
  embedded("evo-ring-first", "168x164", 8),
  embedded("traits-white", "658x22", 0),
  embedded("traits-black", "658x22", 1),
  ...COLORS.flatMap((color, index) => [
    hosted(`dual-${color}`, `${color}-dual`),
    hosted(`ace-${color}`, `${color}-ace`),
    hosted(`outline-digimon-${color}`, `outline-${color}`, 2717),
    hosted(`outline-digimon-${color}-no-cost`, `outline-${color}_nocost`, 2717),
    hosted(`outline-tamer-${color}`, `outline-tamer-${color}`, 2717),
    hosted(`outline-tamer-${color}-no-cost`, `outline-tamer-${color}_nocost`, 2717),
    hosted(`evo-disc-${color}`, `evo_${color}`),
    embedded(`evo-wedge-${color}`, "168x164", index),
    embedded(`cost-wedge-${color}`, "123x123", index),
    embedded(`inherited-${color}`, "658x183", index),
    embedded(`inherited-egg-${color}`, "658x179", index),
    embedded(`name-level-${color}`, "658x91", index),
    embedded(`name-${color}`, "658x76", index),
    embedded(`border-${color}`, "2632x67", index),
  ]),
  ...COLORS.filter((color) => color !== "white").map((color) => hosted(`effect-${color}`, `effectbox_${color}`, 2620)),
  ...COLORS.slice(0, 5).flatMap((color) => [
    hosted(`security-${color}`, `bottom_${color}_security`),
    hosted(`security-digimon-${color}`, `bottom_${color}_mon_security`),
  ]),
  embedded("security-black", "658x183", 7),
  embedded("security-white", "658x183", 8),
  embedded("security-digimon-black", "658x183", 9),
  embedded("security-digimon-white", "658x183", 10),
];

const EMBEDDED_COUNTS = {
  "744x1040": 1,
  "168x164": 9,
  "123x123": 7,
  "658x22": 2,
  "658x183": 11,
  "658x179": 7,
  "658x91": 7,
  "658x76": 7,
  "2632x67": 7,
};

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function readPngSize(png) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

function findEmbeddedImages(bundle) {
  const imagesBySize = Map.groupBy(
    Array.from(bundle.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g), ([, data]) => Buffer.from(data, "base64")),
    (png) => {
      const { width, height } = readPngSize(png);
      return `${width}x${height}`;
    },
  );
  for (const [size, count] of Object.entries(EMBEDDED_COUNTS)) {
    const found = imagesBySize.get(size)?.length ?? 0;
    if (found !== count) {
      throw new Error(`Expected ${count} embedded images of ${size}, found ${found}. Check the layer order again.`);
    }
  }
  return imagesBySize;
}

function findHostedUrls(bundle) {
  const matches = bundle.matchAll(/static\/media\/([^"/]+?)\.[0-9a-f]{20}\.png/g);
  return new Map(Array.from(matches, ([path, name]) => [name, new URL(path, PAGE_URL)]));
}

const temporaryDirectory = mkdtempSync(join(tmpdir(), "aegis-card-frame-"));

try {
  const page = (await download(PAGE_URL)).toString();
  const bundlePath = /<script[^>]*src="([^"]*\/main\.[^"]*js)"/.exec(page)?.[1];
  if (!bundlePath) throw new Error(`Could not find the main script in ${PAGE_URL}`);
  const bundle = (await download(new URL(bundlePath, PAGE_URL))).toString();
  const imagesBySize = findEmbeddedImages(bundle);
  const hostedUrls = findHostedUrls(bundle);
  mkdirSync(OUTPUT_DIRECTORY, { recursive: true });

  for (const { name, source, size, index, placedWidth } of LAYERS) {
    if (source && !hostedUrls.has(source)) throw new Error(`Could not find the layer ${source}`);
    const png = source ? await download(hostedUrls.get(source)) : imagesBySize.get(size)[index];
    const input = join(temporaryDirectory, `${name}.png`);
    writeFileSync(input, png);
    const { width } = readPngSize(png);
    const targetWidth = Math.round(((placedWidth ?? CANVAS_WIDTH) * WORKING_WIDTH) / CANVAS_WIDTH);
    const resize = width > targetWidth ? ["-resize", String(targetWidth), "0"] : [];
    execFileSync("cwebp", [
      "-quiet",
      "-near_lossless",
      "60",
      ...resize,
      input,
      "-o",
      join(OUTPUT_DIRECTORY, `${name}.webp`),
    ]);
  }
  console.log(`Saved ${LAYERS.length} layers in ${OUTPUT_DIRECTORY}`);
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
