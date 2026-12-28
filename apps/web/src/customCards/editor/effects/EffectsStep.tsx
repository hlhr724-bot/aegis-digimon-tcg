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
import { getConfirmationKey } from "@/customCards/editor/draft/getConfirmationKey";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import { undoScriptChange } from "@/customCards/editor/draft/undoScriptChange";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { PrintedSection } from "@/customCards/editor/effects/PrintedSection";
import { replaceClauseText } from "@/customCards/editor/effects/replaceClauseText";
import { ScriptDecision } from "@/customCards/editor/effects/ScriptDecision";
import { ScriptJsonEditor } from "@/customCards/editor/effects/ScriptJsonEditor";
import { ScriptStatusLine } from "@/customCards/editor/effects/ScriptStatusLine";
import { SectionEffects } from "@/customCards/editor/effects/SectionEffects";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import { useReadbackMessages } from "@/customCards/editor/effects/useReadbackMessages";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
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
};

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
}: Props) {
  const { t } = useTranslation();
  const messages = useReadbackMessages();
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
  const shownScript = validScript ?? (script.text === "" ? partialScript : script.lastValidScript);
  const isStale = suggestionStatus !== SuggestionStatus.READY.value;
  const canUseSuggestion =
    script.text !== "" &&
    !isStale &&
    suggestion?.isComplete === true &&
    suggestion.script !== null &&
    suggestion.script.trim() !== script.text.trim() &&
    status !== ScriptStatus.AUTOMATIC.value;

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
        <ScriptStatusLine status={status} problemCount={0} suggestionStatus={SuggestionStatus.IDLE.value} />
        <p>{t("customCards.editor.effects.noTextBody")}</p>
        {script.text === "" ? null : <Alert tone="warning">{t("customCards.editor.effects.unusedScript")}</Alert>}
        <Button variant="secondary" icon={Icons.Pencil} onClick={onAddText}>
          {t("customCards.editor.effects.addText")}
        </Button>
      </div>
    );
  }

  const sections = Object.values(CustomTextSection).filter(
    ({ value, textKey }) =>
      facts[textKey]?.trim() || shownScript?.effects.some((effect) => getEffectSection(effect) === value),
  );

  return (
    <div className="cc-effects">
      <h2 className="cc-step-title">{t("customCards.editor.step.effects")}</h2>
      <ScriptStatusLine status={status} problemCount={scriptProblems.length} suggestionStatus={suggestionStatus}>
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
      </ScriptStatusLine>
      {suggestionStatus === SuggestionStatus.FAILED.value ? (
        <Alert tone="warning" title={t("customCards.editor.suggestion.failed")}>
          <Button variant="secondary" size="sm" icon={Icons.RotateCcw} onClick={retry}>
            {t("customCards.action.retry")}
          </Button>
        </Alert>
      ) : null}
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
        <Button variant="ghost" size="sm" icon={Icons.Copy} onClick={() => setIsCopying(true)}>
          {t("customCards.editor.copy.title")}
        </Button>
        {script.text === "" ? null : (
          <Button variant="ghost" size="sm" icon={Icons.Hand} onClick={keepManual}>
            {t("customCards.editor.decision.manual")}
          </Button>
        )}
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
      {isTextOpen ? <CardTextFields facts={facts} problems={problems} onChange={onFactsChange} /> : null}
      <div className="cc-effects-body" data-view={view}>
        <div className="cc-effects-sections">
          {status === ScriptStatus.INVALID.value ? (
            <Alert tone="warning">
              {t(shownScript ? "customCards.editor.json.showingLast" : "customCards.editor.json.showingNothing")}
            </Alert>
          ) : null}
          {sections.map(({ value: section, textKey }) => (
            <section key={section} className="cc-effects-section" aria-label={t(getTextSectionKey(section))}>
              <h3>{t(getTextSectionKey(section))}</h3>
              <div>
                <h4>{t("customCards.editor.effects.printed")}</h4>
                <PrintedSection
                  text={facts[textKey] ?? ""}
                  clauses={suggestion?.clauses.filter((clause) => clause.section === section) ?? []}
                  isStale={isStale}
                  onOpenCard={setOpenCardId}
                  onReplaceClause={(change) => {
                    const text = replaceClauseText({ text: facts[textKey] ?? "", ...change });
                    if (text !== undefined) {
                      onFactsChange({ [textKey]: text });
                    }
                  }}
                />
              </div>
              <div
                data-dimmed={status === ScriptStatus.INVALID.value || undefined}
                data-readback
                aria-disabled={status === ScriptStatus.INVALID.value || undefined}
              >
                <h4>
                  {t(script.text === "" ? "customCards.editor.effects.understood" : "customCards.editor.effects.does")}
                </h4>
                {shownScript ? (
                  <SectionEffects
                    script={shownScript}
                    section={section}
                    messages={messages}
                    onEdited={validScript && ((edited: CompiledCard) => changeByAuthor(formatCustomScript(edited)))}
                  />
                ) : (
                  <p className="cc-section-empty">{t("customCards.editor.effect.empty")}</p>
                )}
              </div>
            </section>
          ))}
        </div>
        {view === "json" ? (
          <ScriptJsonEditor
            text={script.text}
            problems={scriptProblems}
            onChange={({ text, isTyping }) =>
              onScriptChange(changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value, isTyping }))
            }
          />
        ) : null}
      </div>
      {status === ScriptStatus.UNCONFIRMED.value && validScript ? (
        <section className="cc-script-confirm">
          <h3>{t("customCards.editor.confirm.title")}</h3>
          <p>{t("customCards.editor.confirm.body")}</p>
          <Button
            icon={Icons.Check}
            disabled={!hasScriptBehavior(validScript)}
            onClick={() =>
              onScriptChange({ ...script, confirmedKey: getConfirmationKey({ facts, scriptText: script.text }) })
            }
          >
            {t("customCards.editor.confirm.action")}
          </Button>
          <small>
            {t(
              hasScriptBehavior(validScript)
                ? "customCards.editor.confirm.saveNote"
                : "customCards.editor.confirm.nothing",
            )}
          </small>
        </section>
      ) : null}
      {status === ScriptStatus.MANUAL.value && (script.isKeptManual || !isStale || suggestionStatus === "failed") ? (
        <ScriptDecision
          isKeptManual={script.isKeptManual}
          onMakeAutomatic={makeAutomatic}
          onEditText={() => setIsEditingText(true)}
          onBuild={() => changeByAuthor(partialText || formatCustomScript({ effects: [] }))}
          onCopy={() => setIsCopying(true)}
          onKeepManual={keepManual}
        />
      ) : null}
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
