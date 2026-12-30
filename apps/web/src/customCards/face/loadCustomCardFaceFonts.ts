import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { formatFaceFont } from "@/customCards/face/formatFaceFont";
import "@/customCards/face/customCardFaceFonts.css";

const LATIN_SAMPLE = "ABCXYZabcxyz0123456789…";
const WEIGHT = 700;
const SIZE = 20;

export async function loadCustomCardFaceFonts({ facts }: Pick<CustomCardFaceInput, "facts">): Promise<void> {
  const { name, form, secondForm, attributes, types, optionName } = facts;
  const text = [
    LATIN_SAMPLE,
    name,
    form,
    secondForm,
    ...attributes,
    ...types,
    facts.effectText,
    facts.inheritedEffectText,
    facts.securityEffectText,
    optionName,
    facts.optionEffectText,
    facts.linkRequirementText,
    facts.linkEffectText,
  ].join("");
  await Promise.allSettled(
    Object.values(customCardFaceFonts).map((family) =>
      document.fonts.load(formatFaceFont({ family, size: SIZE, weight: WEIGHT }), text),
    ),
  );
}
