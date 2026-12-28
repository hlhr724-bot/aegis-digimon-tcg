import { useMemo, useRef, useState } from "react";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { addCustomScriptAction } from "@aegis/shared/customCards/script/addCustomScriptAction";
import { byHandTriggers } from "@aegis/shared/customCards/script/byHandTriggers";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type {
  CustomScriptEffectReadback,
  ReadbackValueSegment,
} from "@aegis/shared/customCards/script/CustomScriptReadback";
import type { CustomScriptValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import { isByHandEffect } from "@aegis/shared/customCards/script/isByHandEffect";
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
import { EffectBlock } from "@/customCards/editor/effects/EffectBlock";
import { getPrintedTrigger } from "@/customCards/editor/effects/getPrintedTrigger";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";
import { listTriggerChoices } from "@/customCards/editor/effects/listTriggerChoices";
import { PartsDialog } from "@/customCards/editor/effects/PartsDialog";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { rankActionChoices } from "@/customCards/editor/effects/rankActionChoices";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { SentenceMenu, type SentenceMenuGroup } from "@/customCards/editor/effects/SentenceMenu";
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
  missingDetails?: CompiledCard;
  showsCardDetails?: boolean;
  isPrintedOnly?: boolean;
  isStale?: boolean;
  messages: ReadbackMessages;
  onEdited?: (script: CompiledCard) => void;
  onRemoveSentence?: () => void;
};

type OpenDialog =
  | { kind: "value"; segment: ReadbackValueSegment; token: HTMLElement }
  | { kind: "action"; listPath: CustomScriptPath }
  | { kind: "parts"; effectIndex: number }
  | { kind: "effect" }
  | { kind: "byHand" };

const BY_HAND_ACTIONS: CardEffect["actions"] = [{ kind: "ResolveByHand" }];
const KEYWORD_CHOICE = "keyword";
const SECTION_TRIGGERS: Partial<Record<CustomTextSection, EffectTrigger>> = {
  [CustomTextSection.SECURITY.value]: "Security",
  [CustomTextSection.OPTION.value]: "Main",
};

export function SentenceEffects({
  script,
  section,
  effectIndexes,
  sentence,
  suggestedEffects = [],
  missingDetails,
  showsCardDetails = false,
  isPrintedOnly = false,
  isStale = false,
  messages,
  onEdited,
  onRemoveSentence,
}: Props) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isRefused, setIsRefused] = useState(false);
  const readback = useMemo(() => readCustomScript(script), [script]);
  const actionChoices = useMemo(
    () => rankActionChoices({ choices: dialog?.kind === "action" ? listActionChoices({ messages, t }) : [], sentence }),
    [dialog?.kind, messages, sentence, t],
  );
  const triggerChoices = useMemo(() => listTriggerChoices(messages), [messages]);
  const effects = effectIndexes.flatMap((index) => {
    const effect = readback.effects[index];
    return effect ? [{ effect, index }] : [];
  });
  const cardDetails = showsCardDetails ? readback.cardDetails : [];
  const isEmpty = effects.length === 0 && cardDetails.length === 0;
  const canBeHalfScripted = sentence !== undefined && sentence.length <= customScriptLimits.proseMaxLength;
  const byHandChoices = triggerChoices.filter(({ value }) => byHandTriggers.includes(value));
  const printedTrigger = getPrintedTrigger(sentence ?? "");
  const onEditValue =
    onEdited &&
    ((segment: ReadbackValueSegment, token: HTMLElement) => {
      token.focus();
      setDialog({ kind: "value", segment, token });
    });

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
    const trigger = SECTION_TRIGGERS[section] ?? getPrintedTrigger(sentence ?? "");
    if (trigger === undefined) {
      setDialog({ kind: "effect" });
    } else {
      addEffects([createSectionEffect({ section, trigger, sentence })]);
    }
  }

  function addByHandEffect(trigger: EffectTrigger) {
    addEffects([{ ...createSectionEffect({ section, trigger, sentence }), actions: BY_HAND_ACTIONS }]);
  }

  function startByHand() {
    const trigger = SECTION_TRIGGERS[section];
    if (trigger === undefined) {
      setDialog({ kind: "byHand" });
    } else {
      addByHandEffect(trigger);
    }
  }

  function setPrintedOnly(isOnlyPrinted: boolean) {
    const others = (script.printedOnly ?? []).filter((printed) => printed !== sentence);
    const sentences = isOnlyPrinted && sentence !== undefined ? [...others, sentence] : others;
    apply(setCustomScriptValue({ script, path: ["printedOnly"], value: sentences.length > 0 ? sentences : undefined }));
  }

  function addKnownEffect() {
    if (missingDetails) {
      const { effects: ownEffects } = script;
      apply(
        setCustomScriptValue({ script: { ...missingDetails, ...script }, path: ["effects"], value: [...ownEffects] }),
      );
    } else {
      addEffects(suggestedEffects);
    }
  }

  function isByHand(index: number): boolean {
    const effect = script.effects[index];
    return effect !== undefined && isByHandEffect(effect);
  }

  function getEffectActions({ effect, index }: { effect: CustomScriptEffectReadback; index: number }) {
    const listPath = ["effects", index, "actions"];
    const { frequency, actions } = effect;
    const number = index + 1;
    return {
      label: t("customCards.editor.effect.label", { number }),
      actions: [
        {
          label: t(frequency ? "customCards.editor.effect.removeLimit" : "customCards.editor.effect.addLimit"),
          onSelect: () =>
            apply(
              setCustomScriptValue({
                script,
                path: ["effects", index, "frequency"],
                value: frequency ? undefined : "OncePerTurn",
              }),
            ),
        },
        ...actions.slice(1).map((_, position) => ({
          label: t("customCards.editor.action.moveUp", { number: position + 2 }),
          onSelect: () =>
            apply(moveCustomScriptAction({ script, listPath, fromIndex: position + 1, toIndex: position })),
        })),
        ...(isByHand(index) ? [] : actions).map((_, actionIndex) => ({
          label: t("customCards.editor.action.remove", { number: actionIndex + 1 }),
          isRemoval: true,
          onSelect: () => apply(removeCustomScriptAction({ script, listPath, index: actionIndex })),
        })),
        {
          label: t("customCards.editor.effect.remove", { number }),
          isRemoval: true,
          onSelect: () => apply(removeCustomScriptEffect({ script, index })),
        },
      ],
    };
  }

  function getMenuGroups(): SentenceMenuGroup[] {
    const sentenceActions = [
      ...(cardDetails.length === 0
        ? [{ label: t("customCards.editor.effect.addAnother"), onSelect: startEffect }]
        : []),
      ...(onRemoveSentence && !isStale
        ? [{ label: t("customCards.editor.clause.remove"), isRemoval: true, onSelect: onRemoveSentence }]
        : []),
    ];
    return [
      ...effects.map(getEffectActions),
      { label: sentence ? t("customCards.editor.clause.sentence") : undefined, actions: sentenceActions },
    ];
  }

  const hasSingleEffect = effects.length === 1 && cardDetails.length === 0;
  const menu =
    onEdited && !isEmpty ? (
      <SentenceMenu sentence={sentence ?? t("customCards.editor.effects.noPrintedShort")} groups={getMenuGroups()} />
    ) : null;

  return (
    <div ref={rootRef} className="cc-section-effects" tabIndex={-1}>
      {effects.map(({ effect, index }) => (
        <EffectBlock
          key={index}
          effect={effect}
          number={index + 1}
          messages={messages}
          editing={
            onEditValue && {
              onEditValue,
              menu: hasSingleEffect ? menu : undefined,
              ...(!isByHand(index) && {
                onAddAction: () => setDialog({ kind: "action", listPath: ["effects", index, "actions"] }),
                onChangeParts: () => setDialog({ kind: "parts", effectIndex: index }),
              }),
            }
          }
        />
      ))}
      {cardDetails.map(({ path, segments }) => (
        <p key={path.join(".")} className="cc-card-detail">
          <ReadbackSentence segments={segments} messages={messages} onEditValue={onEditValue} />
        </p>
      ))}
      {isRefused ? <Alert tone="danger">{t("customCards.editor.effect.refused")}</Alert> : null}
      {isPrintedOnly ? <p className="cc-section-empty">{t("customCards.editor.printedOnly.meaning")}</p> : null}
      {onEdited && isPrintedOnly ? (
        <div className="cc-effect-tools">
          <Button variant="secondary" size="sm" icon={Icons.RotateCcw} onClick={() => setPrintedOnly(false)}>
            {t("customCards.editor.printedOnly.undo")}
          </Button>
        </div>
      ) : null}
      {onEdited && isEmpty && !isPrintedOnly ? (
        <div className="cc-effect-tools">
          {suggestedEffects.length > 0 || missingDetails ? (
            <Button variant="secondary" size="sm" icon={Icons.Check} onClick={addKnownEffect}>
              {t("customCards.editor.effect.useSuggested")}
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" icon={Icons.Plus} onClick={startEffect}>
            {t(sentence ? "customCards.editor.effect.build" : "customCards.editor.effect.add")}
          </Button>
          {canBeHalfScripted ? (
            <>
              <Button variant="secondary" size="sm" icon={Icons.Hand} onClick={startByHand}>
                {t("customCards.editor.byHand.choose")}
              </Button>
              <Button variant="secondary" size="sm" icon={Icons.Ban} onClick={() => setPrintedOnly(true)}>
                {t("customCards.editor.printedOnly.choose")}
              </Button>
            </>
          ) : null}
          {onRemoveSentence ? (
            <Button variant="secondary" size="sm" icon={Icons.Trash} disabled={isStale} onClick={onRemoveSentence}>
              {t("customCards.editor.clause.remove")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {hasSingleEffect ? null : menu}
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
            choices={actionChoices.others}
            matches={actionChoices.matches}
            onChoose={(kind) => {
              const chosen = [...actionChoices.matches, ...actionChoices.others].find(({ value }) => value === kind);
              if (chosen) {
                apply(addCustomScriptAction({ script, listPath: dialog.listPath, action: chosen.action }));
              }
            }}
          />
        </SheetDialog>
      ) : null}
      {dialog?.kind === "parts" ? (
        <PartsDialog
          script={script}
          effectIndex={dialog.effectIndex}
          messages={messages}
          onChange={(changed) => apply({ isValid: true, script: changed })}
          onClose={() => setDialog(undefined)}
        />
      ) : null}
      {dialog?.kind === "byHand" ? (
        <SheetDialog title={t("customCards.editor.byHand.whenTitle")} onClose={() => setDialog(undefined)}>
          <p>{t("customCards.editor.byHand.note")}</p>
          <ChoiceList
            label={t("customCards.editor.byHand.whenTitle")}
            choices={byHandChoices.filter(({ value }) => value !== printedTrigger)}
            matches={byHandChoices.filter(({ value }) => value === printedTrigger)}
            onChoose={(chosen) => {
              const trigger = byHandChoices.find(({ value }) => value === chosen)?.value;
              if (trigger !== undefined) {
                addByHandEffect(trigger);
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
