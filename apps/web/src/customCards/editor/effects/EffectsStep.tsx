import { Suspense, useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { scriptRequirementKeys } from "@aegis/shared/customCards/ScriptRequirementKey";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { CustomCardZoomDialog } from "@/customCards/components/CustomCardZoomDialog";
import { CardTextFields } from "@/customCards/editor/details/CardTextFields";
import { adoptSuggestion } from "@/customCards/editor/draft/adoptSuggestion";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import { getFactsBeforeCopy } from "@/customCards/editor/draft/getFactsBeforeCopy";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { keepOptionColors } from "@/customCards/editor/draft/keepOptionColors";
import { listTextSections } from "@/customCards/editor/draft/listTextSections";
import type { CopiedFacts, ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import { trackTextEdit } from "@/customCards/editor/draft/trackTextEdit";
import { undoScriptChange } from "@/customCards/editor/draft/undoScriptChange";
import { SentenceDialog, type SentenceTarget } from "@/customCards/editor/effects/SentenceDialog";
import { addOfficialEffect } from "@/customCards/editor/effects/addOfficialEffect";
import { canWriteAsJson } from "@/customCards/editor/effects/canWriteAsJson";
import { ConfirmScriptButton, type ScriptConfirmation } from "@/customCards/editor/effects/ConfirmScriptButton";
import { getSentenceRows, type SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { getShownScript } from "@/customCards/editor/effects/getShownScript";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { getUnreadTextKey } from "@/customCards/editor/effects/getUnreadTextKey";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { needsNoEffect } from "@/customCards/editor/effects/needsNoEffect";
import { replaceClauseText } from "@/customCards/editor/effects/replaceClauseText";
import { ScriptBanner } from "@/customCards/editor/effects/ScriptBanner";
import { ScriptJsonEditor } from "@/customCards/editor/effects/ScriptJsonEditor";
import { ScriptJsonGuide } from "@/customCards/editor/effects/ScriptJsonGuide";
import { SentenceChangeNotice } from "@/customCards/editor/effects/SentenceChangeNotice";
import { SentenceEffects } from "@/customCards/editor/effects/SentenceEffects";
import { SentenceItem } from "@/customCards/editor/effects/SentenceItem";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import { syncPrintedSentence } from "@/customCards/editor/effects/syncPrintedSentence";
import { updateSentenceRows } from "@/customCards/editor/effects/updateSentenceRows";
import { useReadbackMessages } from "@/customCards/editor/effects/useReadbackMessages";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import { Icons } from "@/design/icons";
import { MenuButton } from "@/design/MenuButton";
import { Alert, Button } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { useMediaQuery } from "@/design/useMediaQuery";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import { createLazyComponent } from "@/net/createLazyComponent";
import "@/customCards/editor/effects/effects.css";

type CustomTextKey = (typeof CustomTextSection)[keyof typeof CustomTextSection]["textKey"];

type Props = {
  facts: CustomCardFacts;
  problems: readonly CustomCardFactsProblem[];
  script: ScriptDraft;
  status: ScriptStatus;
  usedSuggestion: UsedScriptSuggestion;
  confirmation?: ScriptConfirmation;
  onFactsChange: (change: Partial<CustomCardFacts>) => void;
  onTextChange: (change: Partial<CustomCardFacts>) => void;
  onScriptChange: (script: ScriptDraft) => void;
};

type SentenceScripts = { before: ScriptDraft; after: ScriptDraft };

type ChangedRow = { section: CustomTextSection; index: number; wording: string };

type SentenceChange = {
  id: number;
  changedRow?: ChangedRow;
  section: CustomTextSection;
  textKey: CustomTextKey;
  before: string | undefined;
  after: string;
  messageKey: TranslationKey;
  scripts: SentenceScripts;
};

type ChangeSentenceParams = {
  section: CustomTextSection;
  textKey: CustomTextKey;
  text: string;
  rows: readonly SentenceRow[];
  index: number;
  wording: string;
};

type EditEffectParams = Pick<ChangeSentenceParams, "textKey" | "rows" | "index"> & {
  edited: CompiledCard;
  removedIndex?: number;
};
type JsonRequest = { id: number; sentence?: PrintedOnlyClause };

type SyncNotice = {
  textKey: CustomTextKey;
  index: number;
  scriptText: string;
  printedText: string;
  label: TranslationKey;
};

type OfficialCopy = { script: CompiledCard; texts?: CopiedFacts };

type PrintedSentenceParams = { row?: SentenceRow; textKey: CustomTextKey; after: string; wording: string };

type StartFromParams = { section: CustomTextSection; sentence: string; officialScript: string };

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
  confirmation,
  onFactsChange,
  onScriptChange,
  onTextChange,
}: Props) {
  const { t } = useTranslation();
  const messages = useReadbackMessages();
  const isWide = useMediaQuery("(width >= 960px)");
  const [sentenceTarget, setSentenceTarget] = useState<SentenceTarget>();
  const [isEditingText, setIsEditingText] = useState(false);
  const [view, setView] = useState<"words" | "json">("words");
  const [jsonRequest, setJsonRequest] = useState<JsonRequest>();
  const [syncNotice, setSyncNotice] = useState<SyncNotice>();
  const currentNotice =
    syncNotice?.scriptText === script.text && syncNotice.printedText === facts[syncNotice.textKey]
      ? syncNotice
      : undefined;
  const [isCopying, setIsCopying] = useState(false);
  const [openCardId, setOpenCardId] = useState<string>();
  const [sentenceChange, setSentenceChange] = useState<SentenceChange>();
  const { suggestion, status: suggestionStatus, retry } = usedSuggestion;
  const hasTextProblem = problems.some(({ path }) => String(path[0]).endsWith("Text"));
  const isTextOpen = isEditingText || hasTextProblem;
  const { validation } = script;
  const scriptProblems = validation?.isValid === false ? validation.problems : [];
  const isInvalid = status === ScriptStatus.INVALID.value;
  const shownScript = getShownScript({ script, suggestion }) ?? EMPTY_SCRIPT;
  const isStale = suggestionStatus !== SuggestionStatus.READY.value;
  const isReadyForReview =
    status === ScriptStatus.AUTOMATIC.value || (confirmation !== undefined && !confirmation.blocker);
  const [showsReviewLast, setShowsReviewLast] = useState(isReadyForReview);
  if (suggestionStatus !== SuggestionStatus.LOADING.value && showsReviewLast !== isReadyForReview) {
    setShowsReviewLast(isReadyForReview);
  }
  const canUseSuggestion =
    status === ScriptStatus.UNCONFIRMED.value &&
    !isStale &&
    suggestion?.isComplete === true &&
    suggestion.script !== null &&
    suggestion.script.trim() !== script.text.trim() &&
    !script.history.some(({ text }) => text === suggestion.script);
  const sectionRows = getSentenceRows({ suggestion, script: shownScript, isDual: isDualDraft(facts) });
  const sentences = sectionRows.flatMap(({ section, rows }) =>
    rows.map((row, index) => ({ id: `cc-sentence-${section}-${index}`, row })),
  );
  const allRows = sentences.map(({ row }) => row);
  function getOtherPrintedClauses(target: SentenceRow) {
    return allRows.flatMap((row) => {
      if (!row.isPrintedOnly || row === target) {
        return [];
      }
      return [row.location];
    });
  }

  const jsonRow = allRows.find(({ location }) => JSON.stringify(location) === JSON.stringify(jsonRequest?.sentence));

  function openJson(sentence: PrintedOnlyClause | undefined) {
    setView("json");
    setJsonRequest({ id: (jsonRequest?.id ?? 0) + 1, sentence });
  }

  function changeByAuthor(text: string) {
    onScriptChange(changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value }));
  }

  function copyOfficial({ script: copied, texts }: OfficialCopy) {
    setIsCopying(false);
    const text = formatCustomScript(copied);
    if (!texts) {
      changeByAuthor(text);
      return;
    }
    const after = {
      ...texts,
      optionColors: texts.optionColors && keepOptionColors({ colors: facts.colors, optionColors: texts.optionColors }),
    };
    const { effectText, inheritedEffectText, securityEffectText, linkDp, linkRequirementText, linkEffectText } = facts;
    const { optionName, optionEffectText, optionColors } = facts;
    const before = {
      effectText,
      inheritedEffectText,
      securityEffectText,
      linkDp,
      linkRequirementText,
      linkEffectText,
      optionName,
      optionEffectText,
      optionColors,
    };
    onScriptChange(
      changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value, copiedFacts: { before, after } }),
    );
    onFactsChange(after);
  }

  function undoEdit() {
    setSyncNotice(undefined);
    const { printedChanges: changes, copiedFacts } = script.history.at(-1) ?? {};
    if (script.beforeTextEdit) {
      const before = script.beforeTextEdit;
      onFactsChange(
        Object.fromEntries(Object.values(CustomTextSection).map(({ textKey }) => [textKey, before[textKey]])),
      );
      onScriptChange({ ...script, beforeTextEdit: undefined });
      return;
    }
    if (changes) {
      if (changes.some(({ textKey, after }) => (facts[textKey] ?? "") !== after)) {
        return;
      }
      onFactsChange(Object.fromEntries(changes.map(({ textKey, before }) => [textKey, before])));
    }
    if (copiedFacts) {
      onFactsChange(getFactsBeforeCopy({ facts, ...copiedFacts }));
    }
    setSentenceChange(undefined);
    onScriptChange(undoScriptChange(script));
  }

  function keepManual() {
    const cleared = changeScriptText({ script, text: "", origin: ScriptOrigin.SUGGESTION.value });
    setView("words");
    onScriptChange({ ...cleared, isKeptManual: true });
  }

  function makeAutomatic() {
    if (script.reading?.suggestion === suggestion && script.history.at(-1)?.text && !isStale) {
      undoEdit();
      return;
    }
    const automatic = { ...script, isKeptManual: false };
    onScriptChange(suggestion && !isStale ? adoptSuggestion({ script: automatic, suggestion }) : automatic);
  }

  function shouldKeepAction(row: SentenceRow): boolean {
    return (
      script.isSyncPaused === true &&
      script.pausedEdits?.includes(JSON.stringify(row.location)) === true &&
      row.effectIndexes.length > 0 &&
      !row.requirements.length &&
      !row.missingDetails &&
      !row.isPrintedOnly
    );
  }

  function changePrintedSentence({ row, textKey, after, wording }: PrintedSentenceParams): ScriptDraft {
    const keepsAction = wording !== "" && row !== undefined && shouldKeepAction(row);
    if (script.beforeTextEdit || (row && wording !== "" && !keepsAction)) {
      return trackTextEdit({ script, before: facts, after: { ...facts, [textKey]: after } });
    }
    const printedChanges = [{ textKey, before: facts[textKey] ?? "", after }];
    if (!row) {
      return changeScriptText({ script, text: script.text, origin: script.origin, printedChanges });
    }
    return updateSentenceRows({
      script,
      rows: allRows,
      removed: keepsAction ? [] : [row],
      change: keepsAction ? { row, text: wording } : undefined,
      printedChanges,
    });
  }

  function getSentencePosition({ rows, index }: Pick<ChangeSentenceParams, "rows" | "index">) {
    const clause = rows[index]!.clause.text;
    const previousClauses = rows.slice(0, index).map((earlier) => earlier.clause.text);
    return { clause, previousClauses };
  }

  function changeSentence({ section, textKey, text, rows, index, wording }: ChangeSentenceParams) {
    const row = rows[index];
    if (row === undefined) {
      return;
    }
    const after = replaceClauseText({ text, ...getSentencePosition({ rows, index }), wording });
    if (after === undefined) {
      setIsEditingText(true);
      return;
    }
    const changedScript = changePrintedSentence({ row, textKey, after, wording });
    onScriptChange(changedScript);
    onFactsChange({ [textKey]: after });
    setSentenceChange({
      id: (sentenceChange?.id ?? 0) + 1,
      section,
      textKey,
      before: text,
      after,
      changedRow: { section, index, wording },
      messageKey: wording === "" ? "customCards.editor.clause.removed" : "customCards.editor.clause.replaced",
      scripts: { before: script, after: changedScript },
    });
  }

  function undoSentenceChange({ textKey, before, scripts }: SentenceChange) {
    onFactsChange({ [textKey]: before });
    onScriptChange(scripts.before);
    setSentenceChange(undefined);
  }

  const canUndoChange =
    sentenceChange !== undefined &&
    (facts[sentenceChange.textKey] ?? "") === sentenceChange.after &&
    (script.text === sentenceChange.scripts.after.text ||
      script.history
        .at(-1)
        ?.printedChanges?.some(
          ({ textKey, after }) => textKey === sentenceChange.textKey && after === sentenceChange.after,
        ) ||
      (script.origin === ScriptOrigin.SUGGESTION.value &&
        sentenceChange.scripts.after.origin === ScriptOrigin.SUGGESTION.value));
  const changedRow = canUndoChange && isStale ? sentenceChange.changedRow : undefined;
  function getUnreadText({ section, index }: Pick<ChangedRow, "section" | "index">) {
    return section === changedRow?.section && index === changedRow.index ? changedRow.wording : undefined;
  }

  const changeNotice = canUndoChange ? (
    <SentenceChangeNotice
      key={sentenceChange.id}
      message={t(sentenceChange.messageKey)}
      onUndo={() => undoSentenceChange(sentenceChange)}
    />
  ) : null;

  const sentenceDialog = sentenceTarget ? (
    <SentenceDialog
      facts={facts}
      target={sentenceTarget}
      onClose={() => setSentenceTarget(undefined)}
      onApply={({ section: { value, textKey }, text, sentence }) => {
        setSentenceTarget(undefined);
        const edit = sentenceTarget.edit;
        const row = edit && sectionRows.find((entry) => entry.section === value)?.rows[edit.previousClauses.length];
        const changedScript = changePrintedSentence({ row, textKey, after: text, wording: sentence });
        onScriptChange(changedScript);
        onFactsChange({ [textKey]: text });
        setSentenceChange({
          id: (sentenceChange?.id ?? 0) + 1,
          section: value,
          textKey,
          before: facts[textKey],
          after: text,
          changedRow: edit ? { section: value, index: edit.previousClauses.length, wording: sentence } : changedRow,
          messageKey: sentenceTarget.edit
            ? "customCards.editor.clause.replaced"
            : "customCards.editor.clause.effectAdded",
          scripts: { before: script, after: changedScript },
        });
      }}
    />
  ) : null;

  if (status === ScriptStatus.NO_TEXT.value) {
    return (
      <div className="cc-effects">
        <h2 className="cc-step-title">{t("customCards.editor.step.effects")}</h2>
        <ScriptBanner
          status={status}
          isKeptManual={false}
          hasBehavior={false}
          problemCount={0}
          sentences={[]}
          suggestionStatus={SuggestionStatus.IDLE.value}
        />
        {changeNotice}
        <p>{t("customCards.editor.effects.noTextBody")}</p>
        {script.text === "" ? null : <Alert tone="warning">{t("customCards.editor.effects.unusedScript")}</Alert>}
        <Button
          icon={Icons.Plus}
          aria-haspopup="dialog"
          onClick={() => setSentenceTarget({ section: CustomTextSection.EFFECT.value })}
        >
          {t("customCards.editor.effects.addSentence")}
        </Button>
        {sentenceDialog}
      </div>
    );
  }

  const textSections = listTextSections(facts);
  const sections = Object.values(CustomTextSection).flatMap(({ value, textKey }) => {
    const text = facts[textKey] ?? "";
    const { rows = [], otherEffectIndexes = [] } = sectionRows.find(({ section }) => section === value) ?? {};
    return text.trim() === "" && otherEffectIndexes.length === 0
      ? []
      : [{ section: value, textKey, text, rows: text.trim() === "" ? [] : rows, otherEffectIndexes }];
  });
  function startFromOfficial({ section, sentence, officialScript }: StartFromParams): boolean {
    const started = addOfficialEffect({
      script: shownScript,
      officialScript,
      section,
      sentence,
      isDual: isDualDraft(facts),
    });
    if (started) {
      changeByAuthor(formatCustomScript(started));
    }
    return started !== undefined;
  }

  function addExample({ effects = [], ...requirements }: Partial<CompiledCard>): boolean {
    const extended = { ...shownScript, effects: [...shownScript.effects, ...effects] };
    for (const key of scriptRequirementKeys) {
      if (requirements[key]) {
        Object.assign(extended, { [key]: [...(shownScript[key] ?? []), ...requirements[key]] });
      }
    }
    const added = validateCustomScript(extended, script.rules);
    if (added.isValid) {
      changeByAuthor(formatCustomScript(added.script));
    }
    return added.isValid;
  }

  const onEdited =
    isInvalid || script.isKeptManual || script.beforeTextEdit
      ? undefined
      : (edited: CompiledCard) => changeByAuthor(formatCustomScript(edited));

  function editSentenceEffect({ edited, removedIndex, textKey, rows, index }: EditEffectParams) {
    const row = rows[index];
    const synced =
      !script.isSyncPaused &&
      row &&
      suggestion &&
      !isStale &&
      syncPrintedSentence({
        facts,
        textKey,
        row,
        rows: allRows,
        suggestion,
        previous: shownScript,
        edited,
        removedIndex,
        previousClauses: getSentencePosition({ rows, index }).previousClauses,
      });
    if (!synced || !synced.printedChange) {
      const scriptText = synced ? synced.text : formatCustomScript(edited);
      if (
        !synced &&
        row &&
        (row.effectIndexes.length > 0 || row.requirements.length > 0) &&
        !script.isSyncPaused &&
        removedIndex === undefined &&
        edited.effects.length === shownScript.effects.length
      ) {
        setSyncNotice({
          textKey,
          index,
          scriptText,
          printedText: facts[textKey] ?? "",
          label: "customCards.editor.sync.check",
        });
      }
      if (script.isSyncPaused && row) {
        const pausedEdits = new Set(script.pausedEdits);
        pausedEdits.add(JSON.stringify(row.location));
        onScriptChange({
          ...changeScriptText({ script, text: scriptText, origin: ScriptOrigin.AUTHOR.value }),
          pausedEdits: [...pausedEdits],
        });
      } else {
        changeByAuthor(scriptText);
      }
      return;
    }
    const { text, printedChange, reading } = synced;
    setSyncNotice({
      textKey,
      index,
      scriptText: text,
      printedText: printedChange.after,
      label: "customCards.editor.sync.updated",
    });
    onScriptChange({
      ...changeScriptText({ script, text, printedChanges: [printedChange], origin: ScriptOrigin.AUTHOR.value }),
      reading,
    });
    onFactsChange({ [textKey]: printedChange.after });
  }

  const options = [
    {
      key: "text",
      label: t("customCards.editor.effects.editText"),
      onSelect: () => setIsEditingText(true),
      hidden: isTextOpen,
    },
    { key: "copy", label: t("customCards.editor.copy.title"), onSelect: () => setIsCopying(true) },
    {
      key: "json",
      label: t("customCards.editor.json.advanced"),
      onSelect: () => openJson(allRows.find(canWriteAsJson)?.location),
      hidden: view === "json",
    },
    {
      key: "sync",
      label: t(script.isSyncPaused ? "customCards.editor.sync.resume" : "customCards.editor.sync.pause"),
      onSelect: () => onScriptChange({ ...script, isSyncPaused: !script.isSyncPaused, pausedEdits: undefined }),
      hidden: script.isKeptManual,
    },
    {
      key: "manual",
      label: t("customCards.editor.decision.manual"),
      onSelect: keepManual,
      hidden: script.isKeptManual,
    },
  ];
  const banner = (
    <ScriptBanner
      status={status}
      isKeptManual={script.isKeptManual}
      hasBehavior={hasScriptBehavior(shownScript) || needsNoEffect(allRows)}
      problemCount={scriptProblems.length}
      sentences={sentences}
      suggestionStatus={suggestionStatus}
    >
      {confirmation && isWide ? <ConfirmScriptButton {...confirmation} /> : null}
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
    </ScriptBanner>
  );

  return (
    <div className="cc-effects">
      <header className="cc-effects-header">
        <h2 className="cc-step-title">{t("customCards.editor.step.effects")}</h2>
        {script.history.length > 0 ? (
          <Button variant="ghost" size="sm" icon={Icons.RotateCcw} onClick={undoEdit}>
            {t("customCards.action.undo")}
          </Button>
        ) : null}
        <MenuButton
          label={t("customCards.editor.effects.options")}
          menuLabel={t("customCards.editor.effects.options")}
          items={options.filter(({ hidden }) => !hidden)}
        />
      </header>
      {showsReviewLast ? null : banner}
      {sentenceDialog}
      {canUseSuggestion ? (
        <Alert tone="info" title={t("customCards.editor.suggestion.different")}>
          <Button variant="secondary" size="sm" onClick={() => changeByAuthor(suggestion.script ?? "")}>
            {t("customCards.editor.suggestion.use")}
          </Button>
        </Alert>
      ) : null}
      {isTextOpen ? (
        <div className="cc-effects-text">
          <header>
            <p>{t("customCards.editor.text.howTo")}</p>
            {hasTextProblem ? null : (
              <Button variant="ghost" size="sm" icon={Icons.Check} onClick={() => setIsEditingText(false)}>
                {t("customCards.editor.effects.closeText")}
              </Button>
            )}
          </header>
          <CardTextFields facts={facts} problems={problems} onChange={onTextChange} />
        </div>
      ) : null}
      <div className="cc-effects-body" data-view={view}>
        <div className="cc-effects-sections">
          {sections.some(({ section }) => section === sentenceChange?.section) ? null : changeNotice}
          {sections.map(({ section, textKey, text, rows, otherEffectIndexes }) => (
            <section
              key={section}
              className="cc-effects-section"
              aria-label={t(getTextSectionKey(section))}
              data-dimmed={isInvalid || undefined}
            >
              <h3
                id={`cc-section-${section}`}
                className={
                  sections.length === 1 && section === CustomTextSection.EFFECT.value ? "aegis-sr-only" : undefined
                }
              >
                {t(getTextSectionKey(section))}
              </h3>
              {section === sentenceChange?.section ? changeNotice : null}
              <div className="cc-sentence-heads" aria-hidden="true">
                <span>{t("customCards.editor.effects.printed")}</span>
                <span>{t("customCards.editor.effects.does")}</span>
              </div>
              <ol className="cc-sentences" data-stale={isStale || undefined} aria-busy={isStale}>
                {rows.map((row, index) =>
                  getUnreadText({ section, index }) === "" ? null : (
                    <SentenceItem
                      key={index}
                      id={`cc-sentence-${section}-${index}`}
                      row={row}
                      unreadText={getUnreadText({ section, index })}
                      unreadTextKey={getUnreadTextKey(suggestionStatus)}
                      hasOtherSentences={sentences.length > 1}
                      syncLabel={
                        currentNotice?.textKey === textKey && currentNotice.index === index
                          ? currentNotice.label
                          : undefined
                      }
                      isStale={isStale}
                      isKeptManual={script.isKeptManual}
                      onOpenCard={setOpenCardId}
                      onEditSentence={() => setSentenceTarget({ section, edit: getSentencePosition({ rows, index }) })}
                      onWriteJson={() => openJson(row.location)}
                      onRemoveSentence={
                        onEdited && (() => changeSentence({ section, textKey, text, rows, index, wording: "" }))
                      }
                      onUseWording={(wording) => changeSentence({ section, textKey, text, rows, index, wording })}
                      onStartFrom={
                        onEdited &&
                        ((officialScript) => startFromOfficial({ section, sentence: row.clause.text, officialScript }))
                      }
                    >
                      {script.isKeptManual ? (
                        <p className="cc-section-empty">{t("customCards.editor.manual.atTable")}</p>
                      ) : (
                        <SentenceEffects
                          script={shownScript}
                          rules={script.rules}
                          section={section}
                          effectIndexes={row.effectIndexes}
                          sentence={row.clause.text}
                          suggestedEffects={row.suggestedEffects}
                          missingDetails={row.missingDetails}
                          requirements={row.isPrintedOnly ? undefined : row.requirements}
                          printedLocation={row.location}
                          otherPrintedClauses={getOtherPrintedClauses(row)}
                          isPrintedOnly={row.isPrintedOnly}
                          messages={messages}
                          onEdited={
                            onEdited &&
                            ((edited, removedIndex) =>
                              editSentenceEffect({ edited, removedIndex, textKey, rows, index }))
                          }
                        />
                      )}
                    </SentenceItem>
                  ),
                )}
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
                        rules={script.rules}
                        section={section}
                        effectIndexes={otherEffectIndexes}
                        messages={messages}
                        onEdited={onEdited}
                      />
                    </div>
                  </li>
                ) : null}
              </ol>
              {textSections.some(({ value }) => value === section) ? (
                <Button
                  className="cc-add-sentence"
                  variant="secondary"
                  size="sm"
                  icon={Icons.Plus}
                  aria-haspopup="dialog"
                  aria-describedby={`cc-section-${section}`}
                  onClick={() => setSentenceTarget({ section })}
                >
                  {t("customCards.editor.effects.addSentence")}
                </Button>
              ) : null}
            </section>
          ))}
        </div>
        {view === "json" ? (
          <ScriptJsonEditor
            onClose={() => setView("words")}
            text={script.text}
            problems={scriptProblems}
            hasLastValidScript={script.lastValidScript !== undefined}
            guide={
              <ScriptJsonGuide
                key={jsonRequest?.id}
                sentence={jsonRow?.location}
                rules={script.rules}
                messages={messages}
                onAdd={onEdited && jsonRow && canWriteAsJson(jsonRow) ? addExample : undefined}
              />
            }
            onChange={({ text, isTyping }) =>
              onScriptChange(changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value, isTyping }))
            }
          />
        ) : null}
      </div>
      {showsReviewLast ? banner : null}
      {isCopying ? (
        <Suspense fallback={null}>
          <CopyOfficialDialog
            hasScript={script.text !== ""}
            onClose={() => setIsCopying(false)}
            onCopy={copyOfficial}
          />
        </Suspense>
      ) : null}
      {openCardId ? <CustomCardZoomDialog cardId={openCardId} onClose={() => setOpenCardId(undefined)} /> : null}
    </div>
  );
}
