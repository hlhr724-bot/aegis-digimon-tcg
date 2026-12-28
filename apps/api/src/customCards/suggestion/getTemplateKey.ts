import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

type Params = { section: CustomTextSection; template: string };

export function getTemplateKey({ section, template }: Params): string {
  return `${section === CustomTextSection.SECURITY.value ? section : "card"}:${template}`;
}
