import { Suspense, useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { CustomCardZoomDialog } from "@/customCards/components/CustomCardZoomDialog";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import { CardTextFields } from "@/customCards/editor/details/CardTextFields";
import { adoptSuggestion } from "@/customCards/editor/draft/adoptSuggestion";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import { undoScriptChange } from "@/customCards/editor/draft/undoScriptChange";
import { ConfirmScriptButton } from "@/customCards/editor/effects/ConfirmScriptButton";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { replaceClauseText } from "@/customCards/editor/effects/replaceClauseText";
import { ScriptBanner } from "@/customCards/editor/effects/ScriptBanner";
import { ScriptJsonEditor } from "@/customCards/editor/effects/ScriptJsonEditor";
import { SentenceEffects } from "@/customCards/editor/effects/SentenceEffects";
import { SentenceItem } from "@/customCards/editor/effects/SentenceItem";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import { useReadbackMessages } from "@/customCards/editor/effects/useReadbackMessages";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n/useTranslation";
import { createLazyComponent } from "@/net/createLazyComponent";
import "@/customCards/editor/effects/effects.css";

type Props = {
  facts: CustomCardFacts;
  problems: readonly CustomCardFactsProblem[];
  script: ScriptDraft;
  status: ScriptStatus;
  usedSuggestion: UsedScriptSuggestion;
  onFactsChange: (change: Partial<CustomCardFacts>) => void;
  onScriptChange: (script: ScriptDraft) => void;
  onAddText: () => void;
  onConfirm: () => void;
};

const EMPTY_SCRIPT: CompiledCard = { coverage: "full", effects: [], residual: [] };

const CopyOfficialDialog = createLazyComponent({
  load: () => import("@/customCards/editor/effects/CopyOfficialDialog"),
  pick: (module) => module.CopyOfficialDialog,
});

export function EffectsStep({
  facts,
  problems,
  script,
  status,
  usedSuggestion,
  onFactsChange,
  onScriptChange,
  onAddText,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const messages = useReadbackMessages();
  const isWide = useMediaQuery("(width >= 960px)");
  const [isEditingText, setIsEditingText] = useState(false);
  const [view, setView] = useState<"words" | "json">("words");
  const [isCopying, setIsCopying] = useState(false);
  const [openCardId, setOpenCardId] = useState<string>();
  const { suggestion, status: suggestionStatus, retry } = usedSuggestion;
  const hasTextProblem = problems.some(({ path }) => String(path[0]).endsWith("Text"));
  const isTextOpen = isEditingText || hasTextProblem;
  const { validation } = script;
  const validScript = validation?.isValid ? validation.script : undefined;
  const scriptProblems = validation?.isValid === false ? validation.problems : [];
  const partialText = script.text === "" && !script.isKeptManual ? suggestion?.script : undefined;
  const partial = partialText ? validateCustomScriptText(partialText) : undefined;
  const partialScript = partial?.isValid ? partial.script : undefined;
  const isInvalid = status === ScriptStatus.INVALID.value;
  const shownScript = validScript ?? (script.text === "" ? partialScript : script.lastValidScript) ?? EMPTY_SCRIPT;
  const isStale = suggestionStatus !== SuggestionStatus.READY.value;
  const canUseSuggestion =
    status === ScriptStatus.UNCONFIRMED.value &&
    !isStale &&
    suggestion?.isComplete === true &&
    suggestion.script !== null &&
    suggestion.script.trim() !== script.text.trim() &&
    !script.previousTexts.includes(suggestion.script);
  const sectionRows = getSentenceRows({ suggestion, script: shownScript });
  const allRows = sectionRows.flatMap(({ rows }) => rows);
  const cardDetailRow = allRows.find((row) => row.isUnderstood && row.clause.effectCount === 0);

  function changeByAuthor(text: string) {
    onScriptChange(changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value }));
  }

  function keepManual() {
    const cleared = changeScriptText({ script, text: "", origin: ScriptOrigin.SUGGESTION.value });
    setView("words");
    onScriptChange({ ...cleared, isKeptManual: true });
  }

  function makeAutomatic() {
    const automatic = { ...script, isKeptManual: false };
    onScriptChange(suggestion && !isStale ? adoptSuggestion({ script: automatic, suggestion }) : automatic);
  }

  if (status === ScriptStatus.NO_TEXT.value) {
    return (
      <div className="cc-effects">
        <h2 className="cc-step-title">{t("customCards.editor.step.effects")}</h2>
        <ScriptBanner
          status={status}
          isKeptManual={false}
          hasBehavior={false}
          problemCount={0}
          rows={[]}
          suggestionStatus={SuggestionStatus.IDLE.value}
        />
        <p>{t("customCards.editor.effects.noTextBody")}</p>
        {script.text === "" ? null : <Alert tone="warning">{t("customCards.editor.effects.unusedScript")}</Alert>}
        <Button variant="secondary" icon={Icons.Pencil} onClick={onAddText}>
          {t("customCards.editor.effects.addText")}
        </Button>
      </div>
    );
  }

  const sections = Object.values(CustomTextSection).flatMap(({ value, textKey }) => {
    const text = facts[textKey] ?? "";
    const { rows = [], otherEffectIndexes = [] } = sectionRows.find(({ section }) => section === value) ?? {};
    return text.trim() === "" && otherEffectIndexes.length === 0
      ? []
      : [{ section: value, textKey, text, rows: text.trim() === "" ? [] : rows, otherEffectIndexes }];
  });
  const onEdited =
    isInvalid || script.isKeptManual ? undefined : (edited: CompiledCard) => changeByAuthor(formatCustomScript(edited));

  return (
    <div className="cc-effects">
      <h2 className="cc-step-title">{t("customCards.editor.step.effects")}</h2>
      <ScriptBanner
        status={status}
        isKeptManual={script.isKeptManual}
        hasBehavior={hasScriptBehavior(shownScript)}
        problemCount={scriptProblems.length}
        rows={allRows}
        suggestionStatus={suggestionStatus}
      >
        {status === ScriptStatus.UNCONFIRMED.value && isWide ? (
          <ConfirmScriptButton script={shownScript} suggestion={suggestion} onConfirm={onConfirm} />
        ) : null}
        {script.isKeptManual ? (
          <Button variant="secondary" size="sm" onClick={makeAutomatic}>
            {t("customCards.editor.manual.undo")}
          </Button>
        ) : null}
        {suggestionStatus === SuggestionStatus.FAILED.value ? (
          <Button variant="secondary" size="sm" icon={Icons.RotateCcw} onClick={retry}>
            {t("customCards.action.retry")}
          </Button>
        ) : null}
        {isInvalid && view === "words" ? (
          <Button variant="secondary" size="sm" onClick={() => setView("json")}>
            {t("customCards.editor.json.open")}
          </Button>
        ) : null}
        {script.previousTexts.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            icon={Icons.RotateCcw}
            onClick={() => onScriptChange(undoScriptChange(script))}
          >
            {t("customCards.action.undo")}
          </Button>
        ) : null}
      </ScriptBanner>
      {canUseSuggestion ? (
        <Alert tone="info" title={t("customCards.editor.suggestion.different")}>
          <Button variant="secondary" size="sm" onClick={() => changeByAuthor(suggestion.script ?? "")}>
            {t("customCards.editor.suggestion.use")}
          </Button>
        </Alert>
      ) : null}
      <div className="cc-effects-tools">
        <Button
          variant="ghost"
          size="sm"
          icon={isTextOpen ? Icons.Check : Icons.Pencil}
          aria-expanded={isTextOpen}
          onClick={() => setIsEditingText(!isEditingText)}
        >
          {t(isTextOpen ? "customCards.editor.effects.closeText" : "customCards.editor.effects.editText")}
        </Button>
        {script.isKeptManual ? null : (
          <Button variant="ghost" size="sm" icon={Icons.Hand} onClick={keepManual}>
            {t("customCards.editor.decision.manual")}
          </Button>
        )}
        <Button variant="ghost" size="sm" icon={Icons.Copy} onClick={() => setIsCopying(true)}>
          {t("customCards.editor.copy.title")}
        </Button>
        <SegmentedControl
          label={t("customCards.editor.json.view")}
          options={[
            { value: "words", label: t("customCards.editor.json.words") },
            { value: "json", label: t("customCards.editor.json.advanced") },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      {isTextOpen ? (
        <div className="cc-effects-text">
          <p>{t("customCards.editor.text.howTo")}</p>
          <CardTextFields facts={facts} problems={problems} onChange={onFactsChange} />
        </div>
      ) : null}
      <div className="cc-effects-body" data-view={view}>
        <div className="cc-effects-sections">
          {sections.map(({ section, textKey, text, rows, otherEffectIndexes }) => (
            <section
              key={section}
              className="cc-effects-section"
              aria-label={t(getTextSectionKey(section))}
              data-dimmed={isInvalid || undefined}
            >
              <h3>{t(getTextSectionKey(section))}</h3>
              <div className="cc-sentence-heads" aria-hidden="true">
                <span>{t("customCards.editor.effects.printed")}</span>
                <span>{t("customCards.editor.effects.does")}</span>
              </div>
              <ol className="cc-sentences" data-stale={isStale || undefined} aria-busy={isStale}>
                {rows.map((row, index) => (
                  <SentenceItem
                    key={`${index}:${row.clause.text}`}
                    row={row}
                    isStale={isStale}
                    isKeptManual={script.isKeptManual}
                    hasScript={script.text !== ""}
                    onOpenCard={setOpenCardId}
                    onUseWording={(wording) => {
                      const replaced = replaceClauseText({
                        text,
                        clause: row.clause.text,
                        occurrence: rows.slice(0, index).filter(({ clause }) => clause.text === row.clause.text).length,
                        wording,
                      });
                      if (replaced !== undefined) {
                        onFactsChange({ [textKey]: replaced });
                      }
                    }}
                  >
                    {script.isKeptManual ? (
                      <p className="cc-section-empty">{t("customCards.editor.manual.byHand")}</p>
                    ) : (
                      <SentenceEffects
                        script={shownScript}
                        section={section}
                        effectIndexes={row.effectIndexes}
                        sentence={row.clause.text}
                        suggestedEffects={row.suggestedEffects}
                        showsCardDetails={row === cardDetailRow}
                        messages={messages}
                        onEdited={onEdited}
                      />
                    )}
                  </SentenceItem>
                ))}
                {otherEffectIndexes.length > 0 || rows.length === 0 ? (
                  <li className="cc-sentence">
                    <div className="cc-sentence-printed">
                      <p>
                        {rows.length === 0 && text.trim() !== "" ? (
                          <EffectText text={text} />
                        ) : (
                          t("customCards.editor.effects.noPrintedText")
                        )}
                      </p>
                    </div>
                    <div className="cc-sentence-effect">
                      <SentenceEffects
                        script={shownScript}
                        section={section}
                        effectIndexes={otherEffectIndexes}
                        messages={messages}
                        onEdited={onEdited}
                      />
                    </div>
                  </li>
                ) : null}
              </ol>
            </section>
          ))}
        </div>
        {view === "json" ? (
          <ScriptJsonEditor
            text={script.text}
            problems={scriptProblems}
            hasLastValidScript={script.lastValidScript !== undefined}
            onChange={({ text, isTyping }) =>
              onScriptChange(changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value, isTyping }))
            }
          />
        ) : null}
      </div>
      {isCopying ? (
        <Suspense fallback={null}>
          <CopyOfficialDialog
            hasScript={script.text !== ""}
            onClose={() => setIsCopying(false)}
            onCopy={({ script: copied, texts }) => {
              setIsCopying(false);
              changeByAuthor(formatCustomScript(copied));
              if (texts) {
                onFactsChange(texts);
              }
            }}
          />
        </Suspense>
      ) : null}
      {openCardId ? <CustomCardZoomDialog cardId={openCardId} onClose={() => setOpenCardId(undefined)} /> : null}
    </div>
  );
}
