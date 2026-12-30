import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { MissingRequirement, RequirementRange } from "@/customCards/editor/effects/bindSentenceRequirements";
import { isFaceUpSecurityEffect } from "@aegis/shared/customCards/isFaceUpSecurityEffect";
import { readPrintedTiming } from "@aegis/shared/customCards/readPrintedTiming";
import type { Action } from "@aegis/shared/effects/ir/actions/action";
import { useMemo, useRef, useState } from "react";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { addCustomScriptAction } from "@aegis/shared/customCards/script/addCustomScriptAction";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import type { CustomScriptValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import { listScriptPlaces } from "@aegis/shared/customCards/script/listScriptPlaces";
import { ScriptPlaceKind } from "@aegis/shared/customCards/script/ScriptPlaceKind";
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
import { PartsDialog } from "@/customCards/editor/effects/PartsDialog";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { rankActionChoices } from "@/customCards/editor/effects/rankActionChoices";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { ValueDialog } from "@/customCards/editor/effects/ValueDialog";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  script: CompiledCard;
  rules?: CustomScriptRules;
  section: CustomTextSection;
  effectIndexes: readonly number[];
  sentence?: string;
  suggestedEffects?: readonly CardEffect[];
  missingDetails?: readonly MissingRequirement[];
  showsCardDetails?: boolean;
  requirements?: readonly RequirementRange[];
  printedLocation?: PrintedOnlyClause;
  otherPrintedClauses?: PrintedOnlyClause[];
  isPrintedOnly?: boolean;
  messages: ReadbackMessages;
  onEdited?: (script: CompiledCard, removedIndex?: number) => void;
};

type OpenDialog =
  | { kind: "value"; segment: ReadbackValueSegment; token: HTMLElement }
  | { kind: "action"; listPath: CustomScriptPath }
  | { kind: "firstAction" }
  | { kind: "parts"; effectIndex: number }
  | { kind: "effect" };

const KEYWORD_CHOICE = "keyword";
const SECTION_TRIGGERS: Partial<Record<CustomTextSection, EffectTrigger>> = {
  [CustomTextSection.SECURITY.value]: "Security",
  [CustomTextSection.OPTION.value]: "Main",
};

export function SentenceEffects({
  script,
  rules,
  section,
  effectIndexes,
  sentence,
  suggestedEffects = [],
  missingDetails,
  showsCardDetails = false,
  requirements = [],
  printedLocation,
  otherPrintedClauses = [],
  isPrintedOnly = false,
  messages,
  onEdited,
}: Props) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isRefused, setIsRefused] = useState(false);
  const readback = useMemo(() => readCustomScript(script), [script]);
  const triggerChoices = useMemo(() => listTriggerChoices({ messages, rules }), [messages, rules]);
  const effects = effectIndexes.flatMap((index) => {
    const effect = readback.effects[index];
    return effect ? [{ effect, index }] : [];
  });
  const cardDetails = showsCardDetails
    ? readback.cardDetails
    : requirements.flatMap(({ key, start, count }) => {
        const values = script[key]?.slice(start, start + count);
        return values?.length ? readCustomScript({ effects: [], [key]: values }).cardDetails : [];
      });
  const isEmpty = effects.length === 0 && cardDetails.length === 0;
  const canStart = Boolean(
    onEdited &&
    isEmpty &&
    !isPrintedOnly &&
    sentence &&
    !missingDetails &&
    !suggestedEffects.length &&
    !SECTION_TRIGGERS[section],
  );
  const timing = canStart && sentence ? readPrintedTiming(sentence) : undefined;
  const firstTrigger = timing?.triggers.length === 1 ? timing.triggers[0] : undefined;
  const showsActions = !!firstTrigger || dialog?.kind === "action" || dialog?.kind === "firstAction";
  const actionChoices = useMemo(
    () => rankActionChoices({ choices: showsActions ? listActionChoices({ messages, t, rules }) : [], sentence }),
    [showsActions, messages, sentence, t, rules],
  );
  const shortcuts = actionChoices.matches.length
    ? actionChoices.matches.filter((choice) => choice.note.length <= 80).slice(0, 3)
    : actionChoices.others.filter((choice) => choice.value === "Draw" || choice.value === "GainMemory");
  const canStoreSentence = sentence !== undefined && sentence.length <= customScriptLimits.proseMaxLength;
  const onEditValue =
    onEdited &&
    ((segment: ReadbackValueSegment, token: HTMLElement) => {
      token.focus();
      const [key, index, ...rest] = segment.path;
      const range = requirements.find((entry) => entry.key === key);
      const target =
        range && typeof key === "string" && typeof index === "number"
          ? { ...segment, path: [key, index + range.start, ...rest] }
          : segment;
      setDialog({ kind: "value", segment: target, token });
    });

  function apply(change: CustomScriptValidation, removedIndex?: number) {
    const validation = change.isValid && rules ? validateCustomScript(change.script, rules) : change;
    setDialog(undefined);
    setIsRefused(!validation.isValid);
    if (validation.isValid) {
      const addedEffect = validation.script.effects.length > script.effects.length;
      onEdited?.(validation.script, removedIndex);
      requestAnimationFrame(() => {
        const root = rootRef.current;
        if (document.activeElement === document.body || (addedEffect && root?.contains(document.activeElement))) {
          const addActionButtons = root?.querySelectorAll<HTMLElement>(".cc-add-action") ?? [];
          (Array.from(addActionButtons).at(-1) ?? root)?.focus({ preventScroll: !addedEffect });
        }
      });
    }
  }

  function addEffects(added: readonly CardEffect[]) {
    const existing = script.effects.map((effect, index) =>
      canStoreSentence && effectIndexes.includes(index) && !effect.description
        ? { ...effect, description: sentence }
        : effect,
    );
    apply(setCustomScriptValue({ script, path: ["effects"], value: [...existing, ...added] }));
  }

  function addFirstAction(action: Action) {
    if (firstTrigger) {
      const effect = createSectionEffect({ section, trigger: firstTrigger, sentence });
      addEffects([{ ...effect, ...(timing?.frequency && { frequency: timing.frequency }), actions: [action] }]);
    }
  }

  function startEffect() {
    const trigger = SECTION_TRIGGERS[section] ?? getPrintedTrigger(sentence ?? "");
    if (trigger === undefined) {
      setDialog({ kind: "effect" });
    } else {
      addEffects([createSectionEffect({ section, trigger, sentence })]);
    }
  }

  function updateRequirements(useSuggested: boolean): CompiledCard {
    const updated = { ...script };
    for (const { key, start, remove, values } of missingDetails ?? []) {
      const items: unknown[] = [...(script[key] ?? [])];
      items.splice(start, remove, ...(useSuggested ? values : []));
      if (items.length) {
        Object.assign(updated, { [key]: items });
      } else {
        delete updated[key];
      }
    }
    return updated;
  }

  function setPrintedOnly(isOnlyPrinted: boolean) {
    if (!printedLocation) {
      return;
    }
    const clauses = isOnlyPrinted ? [...otherPrintedClauses, printedLocation] : otherPrintedClauses;
    const updated = updateRequirements(false);
    delete updated.printedOnly;
    delete updated.printedOnlyClauses;
    if (clauses.length) {
      updated.printedOnlyClauses = clauses;
    }
    apply(validateCustomScript(updated));
  }

  function addKnownEffect() {
    if (missingDetails) {
      apply(validateCustomScript(updateRequirements(true)));
    } else {
      addEffects(suggestedEffects);
    }
  }

  function getEditing(index: number): EffectEditing | undefined {
    if (!onEditValue) {
      return undefined;
    }
    const hasGroup = readback.effects[index]?.actions.some(
      ({ kind }) => kind === "ConditionalBranch" || kind === "CostGatedBlock",
    );
    const actionNodes = hasGroup
      ? listScriptPlaces({ script, effectIndex: index })
          .filter(({ kind }) => kind === ScriptPlaceKind.ACTION.value)
          .map(({ node }) => node)
      : [];
    return {
      actionNodes,
      onEditValue,
      onAddAction: (listPath) => setDialog({ kind: "action", listPath }),
      onChangeParts: () => setDialog({ kind: "parts", effectIndex: index }),
      onAddLimit: () =>
        apply(setCustomScriptValue({ script, path: ["effects", index, "frequency"], value: "OncePerTurn" })),
      onRemovePart: (key) => apply(setCustomScriptValue({ script, path: ["effects", index, key], value: undefined })),
      onMoveActionUp: ({ listPath, index: fromIndex }) =>
        apply(moveCustomScriptAction({ script, listPath, fromIndex, toIndex: fromIndex - 1 })),
      onRemoveAction: ({ listPath, index: actionIndex, removeList }) =>
        apply(
          removeList
            ? setCustomScriptValue({ script, path: listPath, value: undefined })
            : removeCustomScriptAction({ script, listPath, index: actionIndex }),
        ),
      onRemoveEffect: () => apply(removeCustomScriptEffect({ script, index }), index),
    };
  }

  return (
    <div ref={rootRef} className="cc-section-effects" tabIndex={-1}>
      {effects.map(({ effect, index }) => (
        <EffectBlock
          key={index}
          effect={effect}
          number={index + 1}
          isFaceUpSecurity={script.effects[index] && isFaceUpSecurityEffect(script.effects[index])}
          messages={messages}
          editing={getEditing(index)}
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
      {firstTrigger ? (
        <div className="cc-effect-block cc-first-action">
          <header>
            <b>{triggerChoices.find(({ value }) => value === firstTrigger)?.label}</b>
            {timing?.frequency ? (
              <small>{messages[`customCards.readback.value.frequency.${timing.frequency}`]}</small>
            ) : null}
          </header>
          <div className="cc-effect-tools">
            {shortcuts.map(({ value, note, action }) => (
              <Button
                key={value}
                variant="secondary"
                size="sm"
                icon={Icons.Plus}
                onClick={() => addFirstAction(action)}
              >
                {note}
              </Button>
            ))}
            <Button
              variant="ghost"
              size="sm"
              icon={Icons.Plus}
              className="cc-add-action"
              onClick={() => setDialog({ kind: "firstAction" })}
            >
              {t("customCards.editor.action.add")}
            </Button>
          </div>
        </div>
      ) : null}
      {onEdited && (isEmpty || missingDetails) && !isPrintedOnly ? (
        <div className="cc-effect-tools">
          {suggestedEffects.length > 0 || missingDetails ? (
            <Button variant="secondary" size="sm" icon={Icons.Check} onClick={addKnownEffect}>
              {t("customCards.editor.effect.useSuggested")}
            </Button>
          ) : null}
          {!firstTrigger ? (
            <Button variant="secondary" size="sm" icon={Icons.Plus} onClick={startEffect}>
              {t(sentence ? "customCards.editor.effect.build" : "customCards.editor.effect.add")}
            </Button>
          ) : null}
          {canStoreSentence && isEmpty ? (
            <Button
              className="cc-printed-only"
              variant="ghost"
              size="sm"
              icon={Icons.Ban}
              onClick={() => setPrintedOnly(true)}
            >
              {t("customCards.editor.printedOnly.choose")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {onEdited && !isEmpty && cardDetails.length === 0 && !isPrintedOnly ? (
        <Button className="cc-add-effect" variant="secondary" size="sm" icon={Icons.Plus} onClick={startEffect}>
          {t(sentence ? "customCards.editor.effect.addToSentence" : "customCards.editor.effect.addAnother")}
        </Button>
      ) : null}
      {dialog?.kind === "value" ? (
        <ValueDialog
          script={script}
          rules={rules}
          segment={dialog.segment}
          anchor={dialog.token}
          messages={messages}
          onChoose={(value) => apply(setCustomScriptValue({ script, path: dialog.segment.path, value }))}
          onClose={() => setDialog(undefined)}
        />
      ) : null}
      {dialog?.kind === "action" || dialog?.kind === "firstAction" ? (
        <SheetDialog title={t("customCards.editor.action.title")} onClose={() => setDialog(undefined)}>
          <p>{t("customCards.editor.action.note")}</p>
          <ChoiceList
            label={t("customCards.editor.action.title")}
            choices={actionChoices.others}
            matches={actionChoices.matches}
            onChoose={(kind) => {
              const chosen = [...actionChoices.matches, ...actionChoices.others].find(({ value }) => value === kind);
              if (chosen && dialog.kind === "firstAction") {
                addFirstAction(chosen.action);
              } else if (chosen && dialog.kind === "action") {
                apply(addCustomScriptAction({ script, listPath: dialog.listPath, action: chosen.action }));
              }
            }}
          />
        </SheetDialog>
      ) : null}
      {dialog?.kind === "parts" ? (
        <PartsDialog
          script={script}
          rules={rules}
          effectIndex={dialog.effectIndex}
          messages={messages}
          onChange={(changed) => apply({ isValid: true, script: changed })}
          onClose={() => setDialog(undefined)}
        />
      ) : null}
      {dialog?.kind === "effect" ? (
        <SheetDialog title={t("customCards.editor.effect.whenTitle")} onClose={() => setDialog(undefined)}>
          <ChoiceList
            label={t("customCards.editor.effect.whenTitle")}
            choices={[
              ...triggerChoices,
              ...(rules?.isKeywordBody
                ? []
                : [
                    {
                      value: KEYWORD_CHOICE,
                      label: t("customCards.editor.effect.keyword"),
                      note: "＜Blocker＞, ＜Rush＞…",
                    },
                  ]),
              ...(rules?.keywordNames ?? []).map((name) => ({
                value: `${KEYWORD_CHOICE}:${name}`,
                label: t("customCards.editor.effect.keyword"),
                note: `＜${name}＞`,
              })),
            ]}
            onChoose={(chosen) => {
              const trigger = triggerChoices.find(({ value }) => value === chosen)?.value ?? null;
              const customKeyword = rules?.keywordNames?.find((name) => chosen === `${KEYWORD_CHOICE}:${name}`);
              addEffects([createSectionEffect({ section, trigger, sentence, customKeyword })]);
            }}
          />
        </SheetDialog>
      ) : null}
    </div>
  );
}
