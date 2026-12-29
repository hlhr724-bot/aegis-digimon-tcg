import { useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { parseCustomCardFacts } from "@aegis/shared/customCards/parseCustomCardFacts";
import { splitPrintedClauses } from "@aegis/shared/effects/printedClauses";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { CardTextField } from "@/customCards/editor/details/CardTextField";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { listTextSections } from "@/customCards/editor/draft/listTextSections";
import { replaceClauseText, type ClausePosition } from "@/customCards/editor/effects/replaceClauseText";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type TextSection = (typeof CustomTextSection)[keyof typeof CustomTextSection];
export type SentenceTarget = {
  section: CustomTextSection;
  edit?: ClausePosition;
};
type SentenceEdit = { section: TextSection; text: string; sentence: string };
type Props = {
  facts: CustomCardFacts;
  target: SentenceTarget;
  onApply: (change: SentenceEdit) => void;
  onClose: () => void;
};

type InsertParams = { text: string; sentence: string };

function insertSentence({ text, sentence }: InsertParams): string {
  if (!sentence) {
    return text;
  }
  const firstTimedLine = splitPrintedClauses(text)[0]?.text.split("\n")[0];
  const hasTiming = splitPrintedClauses(sentence).length > 0;
  const timedStart = firstTimedLine && !hasTiming ? text.indexOf(firstTimedLine) : -1;
  const position = timedStart < 0 ? text.length : timedStart;
  const before = text.slice(0, position);
  const after = text.slice(position);
  const separator = before && !before.endsWith("\n") ? "\n" : "";
  return before + separator + sentence + (after ? `\n${after}` : "");
}

export function SentenceDialog({ facts, target, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const { edit } = target;
  const [section, setSection] = useState(target.section);
  const [text, setText] = useState(edit?.clause ?? "");
  const sections = listTextSections(facts);
  const selected = sections.find(({ value }) => value === section) ?? CustomTextSection.EFFECT;
  const { textKey } = selected;
  const sentence = text.trim();
  const previous = facts[textKey] ?? "";
  const nextText = edit
    ? replaceClauseText({ text: previous, ...edit, wording: sentence })
    : insertSentence({ text: previous, sentence });
  const isUnchanged = sentence === (edit?.clause ?? "");
  const parsed = parseCustomCardFacts({ ...facts, [textKey]: nextText });
  const problem = parsed.ok ? undefined : getFactsProblem({ problems: parsed.problems, field: textKey });
  return (
    <SheetDialog
      title={t(edit ? "customCards.editor.clause.edit" : "customCards.editor.effects.addSentence")}
      onClose={onClose}
      closeOnBackdrop={isUnchanged}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button
            icon={edit ? Icons.Check : Icons.Plus}
            disabled={!sentence || isUnchanged || nextText === undefined || problem !== undefined}
            onClick={() => nextText !== undefined && onApply({ section: selected, text: nextText, sentence })}
          >
            {t(edit ? "customCards.editor.clause.apply" : "customCards.editor.effects.addSentence")}
          </Button>
        </>
      }
    >
      <p>{t("customCards.editor.text.howTo")}</p>
      {edit ? null : (
        <div className="cc-effect-section-choice">
          <SegmentedControl
            label={t("customCards.editor.effects.section")}
            options={sections.map(({ value }) => ({ value, label: t(getTextSectionKey(value)) }))}
            value={section}
            onChange={setSection}
          />
        </div>
      )}
      <CardTextField
        focusOnOpen
        section={section}
        text={text}
        totalLength={nextText?.length ?? previous.length}
        problem={getFactsProblemMessage({ problem, t })}
        onChange={setText}
      />
      {sentence && nextText && previous && !problem ? (
        <div className="cc-sentence-preview">
          <b>{t("customCards.editor.effects.printed")}</b>
          <p>
            <EffectText text={nextText} />
          </p>
        </div>
      ) : null}
    </SheetDialog>
  );
}
