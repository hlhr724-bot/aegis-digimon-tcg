import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

type Params = { section: CustomTextSection; template: string };

const { SECURITY, OPTION } = CustomTextSection;
const sectionsWithOwnWordings: ReadonlySet<CustomTextSection> = new Set([SECURITY.value, OPTION.value]);

export function getTemplateKey({ section, template }: Params): string {
  return `${sectionsWithOwnWordings.has(section) ? section : "card"}:${template}`;
}
