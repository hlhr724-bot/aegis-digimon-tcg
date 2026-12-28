import { useMemo, useRef, useState } from "react";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { addCustomScriptAction } from "@aegis/shared/customCards/script/addCustomScriptAction";
import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import type { CustomScriptValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import { moveCustomScriptAction } from "@aegis/shared/customCards/script/moveCustomScriptAction";
import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import { removeCustomScriptAction } from "@aegis/shared/customCards/script/removeCustomScriptAction";
import { removeCustomScriptEffect } from "@aegis/shared/customCards/script/removeCustomScriptEffect";
import { setCustomScriptValue } from "@aegis/shared/customCards/script/setCustomScriptValue";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { ChoiceList } from "@/customCards/editor/effects/ChoiceList";
import { createSectionEffect } from "@/customCards/editor/effects/createSectionEffect";
import { EffectBlock, type EffectEditing } from "@/customCards/editor/effects/EffectBlock";
import { getPrintedTrigger } from "@/customCards/editor/effects/getPrintedTrigger";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";
import { listTriggerChoices } from "@/customCards/editor/effects/listTriggerChoices";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { ValueDialog } from "@/customCards/editor/effects/ValueDialog";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  script: CompiledCard;
  section: CustomTextSection;
  effectIndexes: readonly number[];
  sentence?: string;
  suggestedEffects?: readonly CardEffect[];
  showsCardDetails?: boolean;
  messages: ReadbackMessages;
  onEdited?: (script: CompiledCard) => void;
};

type OpenDialog =
  | { kind: "value"; segment: ReadbackValueSegment; token: HTMLElement }
  | { kind: "action"; listPath: CustomScriptPath }
  | { kind: "effect" };

const KEYWORD_CHOICE = "keyword";

export function SentenceEffects({
  script,
  section,
  effectIndexes,
  sentence,
  suggestedEffects = [],
  showsCardDetails = false,
  messages,
  onEdited,
}: Props) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isRefused, setIsRefused] = useState(false);
  const readback = useMemo(() => readCustomScript(script), [script]);
  const actionChoices = useMemo(
    () => (dialog?.kind === "action" ? listActionChoices({ messages, t }) : []),
    [dialog?.kind, messages, t],
  );
  const triggerChoices = useMemo(() => listTriggerChoices(messages), [messages]);
  const effects = effectIndexes.flatMap((index) => {
    const effect = readback.effects[index];
    return effect ? [{ effect, index }] : [];
  });
  const cardDetails = showsCardDetails ? readback.cardDetails : [];
  const isSecurity = section === CustomTextSection.SECURITY.value;
  const onEditValue =
    onEdited && ((segment: ReadbackValueSegment, token: HTMLElement) => setDialog({ kind: "value", segment, token }));

  function apply(validation: CustomScriptValidation) {
    setDialog(undefined);
    setIsRefused(!validation.isValid);
    if (validation.isValid) {
      onEdited?.(validation.script);
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          const addActionButtons = rootRef.current?.querySelectorAll<HTMLElement>(".cc-add-action") ?? [];
          (Array.from(addActionButtons).at(-1) ?? rootRef.current)?.focus({ preventScroll: true });
        }
      });
    }
  }

  function addEffects(added: readonly CardEffect[]) {
    apply(setCustomScriptValue({ script, path: ["effects"], value: [...script.effects, ...added] }));
  }

  function startEffect() {
    const trigger: EffectTrigger | undefined = isSecurity ? "Security" : getPrintedTrigger(sentence ?? "");
    if (trigger === undefined) {
      setDialog({ kind: "effect" });
    } else {
      addEffects([createSectionEffect({ section, trigger, sentence })]);
    }
  }

  function getEditing(index: number): EffectEditing | undefined {
    if (!onEditValue) {
      return undefined;
    }
    const listPath = ["effects", index, "actions"];
    return {
      onEditValue,
      onToggleLimit: (hasLimit) =>
        apply(
          setCustomScriptValue({
            script,
            path: ["effects", index, "frequency"],
            value: hasLimit ? "OncePerTurn" : undefined,
          }),
        ),
      onAddAction: () => setDialog({ kind: "action", listPath }),
      onMoveAction: (indexes) => apply(moveCustomScriptAction({ script, listPath, ...indexes })),
      onRemoveAction: (actionIndex) => apply(removeCustomScriptAction({ script, listPath, index: actionIndex })),
      onRemoveEffect: () => apply(removeCustomScriptEffect({ script, index })),
    };
  }

  return (
    <div ref={rootRef} className="cc-section-effects" tabIndex={-1}>
      {effects.map(({ effect, index }) => (
        <EffectBlock key={index} effect={effect} number={index + 1} messages={messages} editing={getEditing(index)} />
      ))}
      {cardDetails.map(({ path, segments }) => (
        <p key={path.join(".")} className="cc-card-detail">
          <ReadbackSentence segments={segments} messages={messages} onEditValue={onEditValue} />
        </p>
      ))}
      {isRefused ? <Alert tone="danger">{t("customCards.editor.effect.refused")}</Alert> : null}
      {onEdited && cardDetails.length === 0 ? (
        <div className="cc-effect-tools">
          {effects.length === 0 && suggestedEffects.length > 0 ? (
            <Button variant="secondary" size="sm" icon={Icons.Check} onClick={() => addEffects(suggestedEffects)}>
              {t("customCards.editor.effect.useSuggested")}
            </Button>
          ) : null}
          <Button
            variant={effects.length === 0 ? "secondary" : "ghost"}
            size="sm"
            icon={Icons.Plus}
            onClick={startEffect}
          >
            {t(effects.length === 0 && sentence ? "customCards.editor.effect.build" : "customCards.editor.effect.add")}
          </Button>
        </div>
      ) : null}
      {dialog?.kind === "value" ? (
        <ValueDialog
          script={script}
          segment={dialog.segment}
          anchor={dialog.token}
          messages={messages}
          onChoose={(value) => apply(setCustomScriptValue({ script, path: dialog.segment.path, value }))}
          onClose={() => setDialog(undefined)}
        />
      ) : null}
      {dialog?.kind === "action" ? (
        <SheetDialog title={t("customCards.editor.action.title")} onClose={() => setDialog(undefined)}>
          <p>{t("customCards.editor.action.note")}</p>
          <ChoiceList
            label={t("customCards.editor.action.title")}
            choices={actionChoices}
            onChoose={(kind) => {
              const chosen = actionChoices.find(({ value }) => value === kind);
              if (chosen) {
                apply(addCustomScriptAction({ script, listPath: dialog.listPath, action: chosen.action }));
              }
            }}
          />
        </SheetDialog>
      ) : null}
      {dialog?.kind === "effect" ? (
        <SheetDialog title={t("customCards.editor.effect.whenTitle")} onClose={() => setDialog(undefined)}>
          <ChoiceList
            label={t("customCards.editor.effect.whenTitle")}
            choices={[
              ...triggerChoices,
              { value: KEYWORD_CHOICE, label: t("customCards.editor.effect.keyword"), note: "＜Blocker＞, ＜Rush＞…" },
            ]}
            onChoose={(chosen) => {
              const trigger = triggerChoices.find(({ value }) => value === chosen)?.value ?? null;
              addEffects([createSectionEffect({ section, trigger, sentence })]);
            }}
          />
        </SheetDialog>
      ) : null}
    </div>
  );
}
