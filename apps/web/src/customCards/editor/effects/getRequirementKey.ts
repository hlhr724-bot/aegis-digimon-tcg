import type { ScriptRequirementKey } from "@aegis/shared/customCards/ScriptRequirementKey";

const LINES: readonly { label: string; key: ScriptRequirementKey }[] = [
  { label: "(?:burst )?digivol(?:ve|ution)", key: "digivolutionRequirement" },
  { label: "dna digivol(?:ve|ution)", key: "dnaDigivolveRequirement" },
  { label: "app fusion", key: "appFusionRequirement" },
  { label: "assembly", key: "assemblyRequirement" },
  { label: "digixros", key: "digiXrosRequirement" },
];

const READERS = LINES.map(({ label, key }) => ({
  key,
  line: new RegExp(String.raw`^\s*\(?(?:[[<＜]${label}\b[^\]>＞]*[\]>＞:]|${label}(?: -\d+)?:)`, "i"),
}));

export function getRequirementKey(text: string): ScriptRequirementKey | undefined {
  return READERS.find(({ line }) => line.test(text))?.key;
}
