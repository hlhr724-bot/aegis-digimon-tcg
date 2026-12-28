import { useMemo, useState } from "react";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { addCustomScriptAction } from "@aegis/shared/customCards/script/addCustomScriptAction";
import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import type { CustomScriptValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import { listCustomScriptTriggers } from "@aegis/shared/customCards/script/listCustomScriptTriggers";
import { moveCustomScriptAction } from "@aegis/shared/customCards/script/moveCustomScriptAction";
import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import { removeCustomScriptAction } from "@aegis/shared/customCards/script/removeCustomScriptAction";
import { removeCustomScriptEffect } from "@aegis/shared/customCards/script/removeCustomScriptEffect";
import { setCustomScriptValue } from "@aegis/shared/customCards/script/setCustomScriptValue";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { addSectionEffect } from "@/customCards/editor/effects/addSectionEffect";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import { ChoiceList } from "@/customCards/editor/effects/ChoiceList";
import { EffectBlock, type EffectEditing } from "@/customCards/editor/effects/EffectBlock";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";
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
  messages: ReadbackMessages;
  onEdited?: (script: CompiledCard) => void;
};

type OpenDialog =
  | { kind: "value"; segment: ReadbackValueSegment }
  | { kind: "action"; listPath: CustomScriptPath }
  | { kind: "effect" };

const KEYWORD_CHOICE = "keyword";

export function SectionEffects({ script, section, messages, onEdited }: Props) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isRefused, setIsRefused] = useState(false);
  const readback = useMemo(() => readCustomScript(script), [script]);
  const actionChoices = useMemo(
    () => (dialog?.kind === "action" ? listActionChoices(messages) : []),
    [dialog?.kind, messages],
  );
  const effects = readback.effects
    .map((effect, index) => ({ effect, index }))
    .filter(({ index }) => {
      const source = script.effects[index];
      return source !== undefined && getEffectSection(source) === section;
    });
  const cardDetails = section === CustomTextSection.EFFECT.value ? readback.cardDetails : [];
  const triggers = section === CustomTextSection.SECURITY.value ? (["Security"] as const) : listCustomScriptTriggers();
  const onEditValue = onEdited && ((segment: ReadbackValueSegment) => setDialog({ kind: "value", segment }));

  function apply(validation: CustomScriptValidation) {
    setDialog(undefined);
    setIsRefused(!validation.isValid);
    if (validation.isValid) {
      onEdited?.(validation.script);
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
    <div className="cc-section-effects">
      {effects.map(({ effect, index }, position) => (
        <EffectBlock
          key={index}
          effect={effect}
          number={position + 1}
          messages={messages}
          editing={getEditing(index)}
        />
      ))}
      {cardDetails.map(({ path, segments }) => (
        <p key={path.join(".")} className="cc-card-detail">
          <ReadbackSentence segments={segments} messages={messages} onEditValue={onEditValue} />
        </p>
      ))}
      {effects.length === 0 && cardDetails.length === 0 ? (
        <p className="cc-section-empty">{t("customCards.editor.effect.empty")}</p>
      ) : null}
      {isRefused ? <Alert tone="danger">{t("customCards.editor.effect.refused")}</Alert> : null}
      {onEdited ? (
        <Button variant="secondary" size="sm" icon={Icons.Plus} onClick={() => setDialog({ kind: "effect" })}>
          {t("customCards.editor.effect.add")}
        </Button>
      ) : null}
      {dialog?.kind === "value" ? (
        <ValueDialog
          script={script}
          segment={dialog.segment}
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
              ...triggers.map((trigger) => ({
                value: trigger,
                label: capitalizeFirst(messages[`customCards.readback.value.trigger.${trigger}`] ?? trigger),
              })),
              { value: KEYWORD_CHOICE, label: t("customCards.editor.effect.keyword") },
            ]}
            onChoose={(chosen) =>
              apply(
                addSectionEffect({
                  script,
                  section,
                  trigger: triggers.find((trigger) => trigger === chosen) ?? null,
                }),
              )
            }
          />
        </SheetDialog>
      ) : null}
    </div>
  );
}
