import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardLabels.css";

type Props = { sentences?: HalfScriptedSentences };

const LISTS = [
  { mode: "byHand", labelKey: "customCards.halfScripted.byHand" },
  { mode: "printedOnly", labelKey: "customCards.halfScripted.printedOnly" },
] as const;

export function HalfScriptedList({ sentences }: Props) {
  const { t } = useTranslation();
  return LISTS.map(({ mode, labelKey }) =>
    sentences?.[mode]?.length ? (
      <section key={mode} className="cc-half-scripted">
        <strong>{t(labelKey)}</strong>
        <ul>
          {sentences[mode].map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
      </section>
    ) : null,
  );
}
