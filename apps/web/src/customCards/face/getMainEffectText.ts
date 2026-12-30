import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";
import { getCustomCardFramedLine } from "@/customCards/face/getCustomCardFramedLine";
import { splitCustomCardText } from "@/customCards/face/splitCustomCardText";

const SECURITY_LABEL = "[Security]";

function isRequirement(line: string): boolean {
  const kind = getCustomCardFramedLine(splitCustomCardText(line)[0] ?? []);
  return kind !== undefined && kind !== CustomCardFramedLine.RULE.value;
}

export function getMainEffectText({
  effectText = "",
  inheritedEffectText,
  securityEffectText,
  linkDp,
}: CustomCardFacts): string {
  const securityText = securityEffectText?.trim();
  const isFootTaken = linkDp !== undefined || Boolean(inheritedEffectText?.trim());
  if (!securityText || !isFootTaken) {
    return effectText.trim();
  }
  const lines = effectText.split("\n").filter((line) => line.trim() !== "");
  const firstEffect = lines.findIndex((line) => !isRequirement(line));
  const position = firstEffect === -1 ? lines.length : firstEffect;
  const labeledText = securityText.startsWith(SECURITY_LABEL) ? securityText : `${SECURITY_LABEL} ${securityText}`;
  return [...lines.slice(0, position), labeledText, ...lines.slice(position)].join("\n");
}
