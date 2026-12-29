import { useId, useMemo, useRef, useState } from "react";
import { countFreeCustomCardSlots } from "@aegis/shared/customCards/countFreeCustomCardSlots";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { hasCustomCardEffectText } from "@aegis/shared/customCards/hasCustomCardEffectText";
import { CustomCardsApiError } from "@/customCards/api/CustomCardsApiError";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { PasteCardExample } from "@/customCards/editor/details/PasteCardExample";
import { getCardEditorErrorKey } from "@/customCards/editor/getCardEditorErrorKey";
import { useAction } from "@/customCards/lab/shared/useAction";
import { PastedCardRow } from "@/customCards/lab/workspace/PastedCardRow";
import { PastedLines } from "@/customCards/lab/workspace/PastedLines";
import { readPastedCards } from "@/customCards/lab/workspace/readPastedCards";
import { Alert, Button } from "@/design/primitives";
import type { Translate } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/pasteCardDialog.css";
import "@/customCards/lab/workspace/pasteCardsDialog.css";

type Props = {
  set: OwnCustomSet;
  onAdded: (added: { set: OwnCustomSet; count: number }) => void;
  onClose: () => void;
};
type ErrorParams = { error: unknown; sentNames: readonly string[]; t: Translate };

function getErrorText({ error, sentNames, t }: ErrorParams): string {
  if (error instanceof CustomCardsApiError) {
    const refusedName = sentNames[Number(error.problems[0]?.path[1])];
    if (refusedName !== undefined) {
      return t("cardLab.pasteCards.refused", { name: refusedName });
    }
    if (error.freeCardSlots !== undefined) {
      return t("cardLab.pasteCards.noRoom", { count: error.freeCardSlots });
    }
  }
  return t(getCardEditorErrorKey(error));
}

export function PasteCardsDialog({ set, onAdded, onClose }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [leftOutIndexes, setLeftOutIndexes] = useState<ReadonlySet<number>>(new Set());
  const [sentNames, setSentNames] = useState<string[]>([]);
  const { isPending, error, run } = useAction();
  const pasted = useMemo(() => readPastedCards(text), [text]);
  const cards = pasted?.cards ?? [];
  const chosenFacts = cards.flatMap(({ completeFacts }, index) =>
    completeFacts && !leftOutIndexes.has(index) ? [completeFacts] : [],
  );
  const freeCount =
    (error instanceof CustomCardsApiError ? error.freeCardSlots : undefined) ??
    countFreeCustomCardSlots(set.cards.map(({ cardNumber }) => cardNumber));
  const excessCount = chosenFacts.length - freeCount;

  function changeText(nextText: string) {
    setText(nextText);
    setLeftOutIndexes(new Set());
  }

  function fillWithExample(example: string) {
    changeText(example);
    textareaRef.current?.focus();
  }

  function toggleCard(index: number) {
    setLeftOutIndexes((current) => {
      const next = new Set(current);
      if (!next.delete(index)) {
        next.add(index);
      }
      return next;
    });
  }

  const addCards = () =>
    void run(async () => {
      setSentNames(chosenFacts.map(({ name }) => name));
      const changedSet = await customCardsApi.createCards({ setId: set.setId, request: { cards: chosenFacts } });
      onAdded({ set: changedSet, count: chosenFacts.length });
    });

  return (
    <SheetDialog
      size="large"
      eyebrow={set.name}
      title={t("cardLab.pasteCards.title")}
      closeOnBackdrop={text === ""}
      onClose={onClose}
      footer={
        <>
          {cards.length > 0 ? (
            <div className="cc-paste-cards-status">
              <p role="status">{t("cardLab.pasteCards.count", { count: chosenFacts.length, free: freeCount })}</p>
              {excessCount > 0 ? (
                <Alert tone="warning">{t("cardLab.pasteCards.tooMany", { count: excessCount })}</Alert>
              ) : null}
              {error === undefined ? null : <Alert tone="danger">{getErrorText({ error, sentNames, t })}</Alert>}
            </div>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button disabled={isPending || chosenFacts.length === 0 || excessCount > 0} onClick={addCards}>
            {t("cardLab.pasteCards.add")}
          </Button>
        </>
      }
    >
      <div className="cc-paste-card">
        <div className="aegis-field">
          <label className="aegis-field__label" htmlFor={id}>
            {t("cardLab.pasteCards.label")}
          </label>
          <textarea
            ref={textareaRef}
            id={id}
            className="aegis-field__control"
            rows={4}
            aria-describedby={`${id}-hint`}
            value={text}
            onChange={(event) => changeText(event.target.value)}
          />
          <p id={`${id}-hint`}>{t("cardLab.pasteCards.hint")}</p>
        </div>
        {pasted ? null : <Alert tone="warning">{t("cardLab.pasteCards.tooLong")}</Alert>}
        {pasted && text.trim() !== "" && cards.length === 0 ? (
          <Alert tone="warning">{t("customCards.editor.paste.unknown")}</Alert>
        ) : null}
        {cards.length > 0 ? null : <PasteCardExample onUse={text.trim() === "" ? fillWithExample : undefined} />}
        {chosenFacts.length > 0 ? (
          <Alert>
            {chosenFacts.some(hasCustomCardEffectText) ? <p>{t("cardLab.pasteCards.manualNote")}</p> : null}
            <p>{t("cardLab.pasteCards.imageNote")}</p>
          </Alert>
        ) : null}
        {cards.length > 0 ? (
          <section aria-labelledby={`${id}-cards`}>
            <h3 id={`${id}-cards`}>{t("cardLab.pasteCards.read", { count: cards.length })}</h3>
            <PastedLines
              title={t("cardLab.pasteCards.unread", { count: pasted?.unreadLines.length ?? 0 })}
              lines={pasted?.unreadLines ?? []}
            />
            <ul className="cc-pasted-cards">
              {cards.map((card, index) => (
                <PastedCardRow
                  key={index}
                  card={card}
                  isIncluded={card.completeFacts !== undefined && !leftOutIndexes.has(index)}
                  onToggle={() => toggleCard(index)}
                />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </SheetDialog>
  );
}
