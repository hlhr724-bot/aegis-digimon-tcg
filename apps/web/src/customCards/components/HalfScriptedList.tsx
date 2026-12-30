import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardLabels.css";

type Props = { sentences?: HalfScriptedSentences };

export function HalfScriptedList({ sentences }: Props) {
  const { t } = useTranslation();
  return sentences?.printedOnly?.length ? (
    <section className="cc-half-scripted">
      <strong>{t("customCards.halfScripted.printedOnly")}</strong>
      <ul>
        {sentences.printedOnly.map((sentence, index) => (
          <li key={`${sentence}-${index}`}>{sentence}</li>
        ))}
      </ul>
    </section>
  ) : null;
}
