import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

type Params = { section: CustomTextSection; text: string };

const securityLabel = /^\s*(?:\[[^\]]+\]\s*)*\[Security\]/i;

export function isMainSecuritySentence({ section, text }: Params): boolean {
  return section === CustomTextSection.EFFECT.value && securityLabel.test(text);
}
