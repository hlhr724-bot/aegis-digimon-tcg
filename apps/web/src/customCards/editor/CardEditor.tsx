import { getCardLimitMessage } from "@/customCards/lab/shared/getCardLimitMessage";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsApiError } from "@/customCards/api/CustomCardsApiError";
import { EmptyState } from "@/customCards/components/EmptyState";
import { canAddCustomCard } from "@aegis/shared/customCards/canAddCustomCard";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomCardFactsProblemCode } from "@aegis/shared/customCards/CustomCardFactsProblemCode";
import { useBotPreview } from "@/customCards/lab/workspace/useBotPreview";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { getCustomScriptRules } from "@aegis/shared/customCards/getCustomScriptRules";
import { getHalfScriptedSentences } from "@aegis/shared/customCards/getHalfScriptedSentences";
import { hasCustomCardEffectText } from "@aegis/shared/customCards/hasCustomCardEffectText";
import { parseCustomCardFacts } from "@aegis/shared/customCards/parseCustomCardFacts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { WizardSteps } from "@/customCards/components/WizardSteps";
import { getDraftCropKey } from "@/customCards/editor/art/getDraftCropKey";
import { InheritedArtDialog } from "@/customCards/editor/art/InheritedArtDialog";
import { getCardFootLayout } from "@/customCards/face/getCardFootLayout";
import { ArtStep } from "@/customCards/editor/art/ArtStep";
import { useCardArt } from "@/customCards/editor/art/useCardArt";
import { CheckState } from "@/customCards/editor/check/CheckState";
import { CheckStep } from "@/customCards/editor/check/CheckStep";
import { listCardChecks } from "@/customCards/editor/check/listCardChecks";
import { DetailsStep } from "@/customCards/editor/details/DetailsStep";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { adoptSuggestion } from "@/customCards/editor/draft/adoptSuggestion";
import { createCardFacts } from "@/customCards/editor/draft/createCardFacts";
import { createScriptDraft } from "@/customCards/editor/draft/createScriptDraft";
import { EditorStep } from "@/customCards/editor/draft/EditorStep";
import { getConfirmationKey } from "@/customCards/editor/draft/getConfirmationKey";
import { getDraftKey } from "@/customCards/editor/draft/getDraftKey";
import { getNextCardNumber } from "@/customCards/editor/draft/getNextCardNumber";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import { getPrintedFacts } from "@/customCards/editor/draft/getPrintedFacts";
import { isCardNumberTaken } from "@/customCards/editor/draft/isCardNumberTaken";
import { getScriptStatus } from "@/customCards/editor/draft/getScriptStatus";
import { getScriptToSave } from "@/customCards/editor/draft/getScriptToSave";
import { listTextSections } from "@/customCards/editor/draft/listTextSections";
import { replaceSetCard } from "@/customCards/editor/draft/replaceSetCard";
import { saveCard } from "@/customCards/editor/draft/saveCard";
import { SaveState } from "@/customCards/editor/draft/SaveState";
import { scriptDraftStorage } from "@/customCards/editor/draft/scriptDraftStorage";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import { trackTextEdit } from "@/customCards/editor/draft/trackTextEdit";
import { EditorHeader } from "@/customCards/editor/EditorHeader";
import { ConfirmScriptButton } from "@/customCards/editor/effects/ConfirmScriptButton";
import { EffectsStep } from "@/customCards/editor/effects/EffectsStep";
import { getConfirmationBlocker } from "@/customCards/editor/effects/getConfirmationBlocker";
import { getShownScript } from "@/customCards/editor/effects/getShownScript";
import { useScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import { getCardEditorErrorKey } from "@/customCards/editor/getCardEditorErrorKey";
import { LeaveDialog } from "@/customCards/editor/leave/LeaveDialog";
import { ArtStatus } from "@/customCards/editor/art/ArtStatus";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { useLeaveGuard } from "@/customCards/editor/leave/useLeaveGuard";
import { CardPreview } from "@/customCards/editor/preview/CardPreview";
import { PreviewDock } from "@/customCards/editor/preview/PreviewDock";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { ConfirmDialog } from "@/customCards/lab/shared/ConfirmDialog";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n/useTranslation";
import { pathForRoute, type AppRoute } from "@/routes";
import "@/customCards/editor/cardEditor.css";

type Props = {
  set: OwnCustomSet;
  cardNumber?: number;
  navigate: (route: AppRoute) => void;
  onNewCard: () => void;
  onSetChanged: (set: OwnCustomSet, savedNumber: number) => void;
};

const STEPS = Object.values(EditorStep);

export function CardEditor({ set, cardNumber, navigate, onNewCard, onSetChanged }: Props) {
  const { t } = useTranslation();
  const { setId, setCode } = set;
  const isWide = useMediaQuery("(width >= 960px)");
  const editorRef = useRef<HTMLDivElement>(null);
  const [savedCard] = useState(() => set.cards.find((card) => card.cardNumber === cardNumber));
  const [assignedNumber, setAssignedNumber] = useState(cardNumber);
  const [chosenNumber, setChosenNumber] = useState(cardNumber);
  const [savedVersion, setSavedVersion] = useState(savedCard?.updatedAt ?? null);
  const [step, setStep] = useState<EditorStep>(EditorStep.DETAILS.value);
  const [textSection, setTextSection] = useState<CustomTextSection>(CustomTextSection.EFFECT.value);
  const [facts, setFacts] = useState<CustomCardFacts>(
    () => savedCard?.facts ?? createCardFacts({ setColors: set.colors }),
  );
  const [artMode, setArtMode] = useState<CustomCardArtMode>(savedCard?.artMode ?? CustomCardArtMode.FRAMED.value);
  const [script, setScript] = useState(() =>
    createScriptDraft({
      rules: getCustomScriptRules(set),
      card: savedCard,
      draft: savedCard && scriptDraftStorage.read({ setId, cardNumber: savedCard.cardNumber, facts: savedCard.facts }),
    }),
  );
  const [overflows, setOverflows] = useState<CustomCardTextBlock[]>([]);
  const { isTesting, testWithBot, feedback } = useBotPreview({ set, navigate });
  const [isSavingCard, setIsSaving] = useState(false);
  const isSaving = isSavingCard || isTesting;
  const [saveError, setSaveError] = useState<unknown>();
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const [isEditingInheritedArt, setIsEditingInheritedArt] = useState(false);
  const cardArt = useCardArt({
    setId,
    savedHash: savedCard?.artImageHash ?? null,
    savedFaceHash:
      savedCard?.faceImageHash ??
      (savedCard?.artImageHash
        ? getDraftCropKey({
            setId,
            cardNumber: savedCard.cardNumber,
            artImageHash: savedCard.artImageHash,
            updatedAt: savedCard.updatedAt,
          })
        : null),
  });
  const { art, crop } = cardArt;
  const isBusy = isSaving || art.status === ArtStatus.PREPARING.value;
  const printedFacts = useMemo(() => getPrintedFacts(facts), [facts]);
  const parsedFacts = useMemo(() => parseCustomCardFacts(printedFacts), [printedFacts]);
  const allProblems = parsedFacts.ok ? [] : parsedFacts.problems;
  const problems =
    failedAttempts > 0
      ? allProblems
      : allProblems.filter(({ code }) => code !== CustomCardFactsProblemCode.REQUIRED.value);
  const hasTextProblem = allProblems.some(
    ({ path, code }) => code !== CustomCardFactsProblemCode.REQUIRED.value && String(path[0]).endsWith("Text"),
  );
  const status = getScriptStatus({ facts: printedFacts, script });
  const shownNumber = chosenNumber ?? assignedNumber ?? getNextCardNumber(set) ?? 1;
  const isNumberTaken =
    chosenNumber !== undefined && isCardNumberTaken({ set, cardNumber: chosenNumber, ownNumber: assignedNumber });
  const displayId = formatCustomCardDisplayId({ setCode, cardNumber: shownNumber });
  const shownArtMode = art.blob === null && art.hash === null ? CustomCardArtMode.NONE.value : artMode;

  const canCropInheritedArt =
    art.blob !== null &&
    shownArtMode === CustomCardArtMode.FRAMED.value &&
    !!getCardFootLayout(printedFacts).inheritedBox;
  const openInheritedArt = canCropInheritedArt ? () => setIsEditingInheritedArt(true) : undefined;

  const draftKey = getDraftKey({
    facts: printedFacts,
    artMode,
    artHash: art.hash ?? (art.blob && "pending"),
    artCrop: crop,
    script,
    cardNumber: chosenNumber,
  });
  const [savedKey, setSavedKey] = useState(draftKey);
  const isDirty = draftKey !== savedKey;
  const needsImage =
    assignedNumber !== undefined && set.cards.some((card) => card.cardNumber === assignedNumber && !card.faceImageHash);
  const shouldSave = isDirty || assignedNumber === undefined || needsImage;
  const { isAsking, leave, stay } = useLeaveGuard({ isDirty, navigate });
  const currentKey = useRef<string>(undefined);

  useLayoutEffect(() => {
    currentKey.current = draftKey;
    return () => {
      currentKey.current = undefined;
    };
  }, [draftKey]);

  const usedSuggestion = useScriptSuggestion({
    setId,
    reading: script.reading,
    beforeTextEdit: script.beforeTextEdit,
    facts: printedFacts,
    isEnabled: step === EditorStep.EFFECTS.value && hasCustomCardEffectText(printedFacts) && !hasTextProblem,
    onSuggestion: ({ suggestion, previous }) =>
      setScript((current) => adoptSuggestion({ script: current, suggestion, previous, facts: printedFacts })),
  });

  useEffect(() => {
    if (failedAttempts > 0) {
      const invalidFields = editorRef.current?.querySelectorAll<HTMLElement>(
        '[aria-invalid="true"], .cc-field-problem',
      );
      for (const problem of invalidFields ?? []) {
        const group = problem.closest("details");
        if (group) {
          group.open = true;
        }
      }
      const invalid =
        editorRef.current?.querySelector<HTMLElement>('input[aria-invalid="true"], select[aria-invalid="true"]') ??
        invalidFields?.[0];
      if (invalid?.matches(".cc-field-problem")) {
        invalid.scrollIntoView?.({ block: "nearest" });
      } else {
        invalid?.focus();
      }
    }
  }, [failedAttempts]);

  function changeFacts(change: Partial<CustomCardFacts>) {
    setFacts((current) => ({ ...current, ...change }));
  }

  function changeText(change: Partial<CustomCardFacts>) {
    const after = getPrintedFacts({ ...facts, ...change });
    if (getPrintedTextKey(after) !== getPrintedTextKey(printedFacts)) {
      setScript((current) =>
        current.validation?.isValid || current.history.length
          ? trackTextEdit({ script: current, before: printedFacts, after })
          : current,
      );
    }
    changeFacts(change);
  }

  function confirmScript() {
    setScript((current) => ({
      ...current,
      confirmedKey: getConfirmationKey({ facts: printedFacts, scriptText: current.text }),
    }));
    editorRef.current?.querySelector<HTMLElement>(".cc-script-status")?.focus({ preventScroll: true });
  }

  function openStep(next: EditorStep) {
    setStep(next);
    editorRef.current?.closest(".aegis-page")?.scrollTo?.({ top: 0 });
  }

  function guardNavigate(route: AppRoute) {
    leaveGuard.run(() => navigate(route));
  }

  async function save(): Promise<boolean> {
    if (isBusy) {
      return false;
    }
    if (!parsedFacts.ok) {
      const invalidSection = listTextSections(printedFacts).find(({ textKey }) =>
        getFactsProblem({ problems: parsedFacts.problems, field: textKey }),
      );
      if (invalidSection) {
        setTextSection(invalidSection.value);
      }
      setStep(EditorStep.DETAILS.value);
      setFailedAttempts((current) => current + 1);
      return false;
    }
    setIsSaving(true);
    setSaveError(undefined);
    try {
      const acceptedArt = artMode === CustomCardArtMode.NONE.value ? null : await cardArt.requireAccepted();
      const latestSet = assignedNumber === undefined ? await customCardsApi.getMySet({ setId }) : set;
      const targetNumber = chosenNumber ?? assignedNumber ?? getNextCardNumber(latestSet);
      if (targetNumber === undefined) {
        throw new CustomCardsApiError({ status: 409, response: { error: CustomCardsError.LIMIT_REACHED.value } });
      }
      if (isCardNumberTaken({ set: latestSet, cardNumber: targetNumber, ownNumber: assignedNumber })) {
        throw new CustomCardsApiError({ status: 409, response: { error: CustomCardsError.CARD_NUMBER_TAKEN.value } });
      }
      const isNewNumber = targetNumber !== assignedNumber;
      const scriptToSave = getScriptToSave({ facts: printedFacts, script });
      const card = await saveCard({
        setId,
        facts: parsedFacts.facts,
        face: {
          setName: set.name,
          setCode,
          cardNumber: targetNumber,
          artMode: acceptedArt ? artMode : CustomCardArtMode.NONE.value,
        },
        art: acceptedArt,
        artCrop: crop,
        script: scriptToSave,
        expectedUpdatedAt: savedVersion,
        previousCardNumber: isNewNumber ? assignedNumber : undefined,
      });
      setSavedVersion(card.updatedAt);
      const isOwnDraft = scriptToSave === null && script.origin !== ScriptOrigin.SUGGESTION.value;
      scriptDraftStorage.write({
        setId,
        cardNumber: targetNumber,
        draft:
          isOwnDraft && script.text !== ""
            ? {
                textKey: getPrintedTextKey(card.facts),
                text: script.text,
                beforeTextEdit: script.beforeTextEdit,
              }
            : undefined,
      });
      if (isNewNumber) {
        if (assignedNumber !== undefined) {
          scriptDraftStorage.write({ setId, cardNumber: assignedNumber });
        }
        setAssignedNumber(targetNumber);
        window.history.replaceState(
          null,
          "",
          pathForRoute(customCardsRoutes.editCard({ setId, cardNumber: targetNumber })),
        );
      }
      const nextKey = getDraftKey({
        facts: printedFacts,
        artMode,
        artHash: acceptedArt?.hash ?? art.hash ?? (art.blob && "pending"),
        artCrop: crop,
        script,
        cardNumber: chosenNumber,
      });
      setSavedKey(nextKey);
      onSetChanged(replaceSetCard({ set: latestSet, card, previousCardNumber: assignedNumber }), card.cardNumber);
      return currentKey.current === nextKey;
    } catch (error) {
      setSaveError(error);
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function saveThen(next: () => void) {
    if (!shouldSave || (await save())) {
      leaveGuard.set(undefined);
      next();
    }
  }

  function getSaveState(): SaveState {
    if (isSaving) {
      return SaveState.SAVING.value;
    }
    if (saveError !== undefined) {
      return SaveState.FAILED.value;
    }
    if (isDirty || needsImage) {
      return SaveState.UNSAVED.value;
    }
    return (assignedNumber === undefined ? SaveState.NEW : SaveState.SAVED).value;
  }

  const cardNumbers = set.cards.map((card) => card.cardNumber).sort((first, second) => first - second);
  if (assignedNumber === undefined && !canAddCustomCard(set)) {
    return (
      <EmptyState
        title={getCardLimitMessage({ cardCount: set.cardCount, t })}
        actions={
          <Button onClick={() => navigate(customCardsRoutes.setWorkspace({ setId }))}>
            {t("customCards.editor.check.backToSet")}
          </Button>
        }
      />
    );
  }
  const hasRoomForAnother = canAddCustomCard({
    ...set,
    cardCount: set.cardCount + Number(assignedNumber === undefined),
  });
  const nextNumber = assignedNumber && cardNumbers.find((current) => current > assignedNumber);
  const isAutomatic = Object.values(ScriptStatus).some(({ value, isAutomatic: runs }) => value === status && runs);
  const previewedCard = {
    facts: printedFacts,
    setName: set.name,
    setCode,
    cardNumber: shownNumber,
    artMode: shownArtMode,
    art: art.blob,
    artCrop: crop,
  };
  const shownScript = getShownScript({ script, suggestion: usedSuggestion.suggestion });
  const sentences = getHalfScriptedSentences({ texts: printedFacts, script: shownScript });
  const checks = listCardChecks({
    hasFactsProblem: !parsedFacts.ok,
    art,
    hasNoArtMode: artMode === CustomCardArtMode.NONE.value,
    overflows: shownArtMode === CustomCardArtMode.FULL.value ? [] : overflows,
    status,
    sentences,
  });
  const needsConfirmation =
    step === EditorStep.EFFECTS.value &&
    (status === ScriptStatus.UNCONFIRMED.value || (status === ScriptStatus.MANUAL.value && !script.isKeptManual));
  const confirmation = needsConfirmation
    ? {
        blocker: getConfirmationBlocker({ facts: printedFacts, script: shownScript, usedSuggestion }),
        onConfirm: confirmScript,
      }
    : undefined;
  const isDetails = step === EditorStep.DETAILS.value;
  const stepIndex = STEPS.findIndex(({ value }) => value === step);
  const previousStep = STEPS[stepIndex - 1];
  const nextStep = STEPS[stepIndex + 1];
  const advance = nextStep ? (
    <Button variant="secondary" onClick={() => openStep(nextStep.value)}>
      {t(nextStep.labelKey)}
      <Icons.ArrowRight size={16} />
    </Button>
  ) : null;
  const finish =
    step === EditorStep.CHECK.value ? (
      <Button
        variant="primary"
        icon={shouldSave ? Icons.Check : Icons.ArrowLeft}
        disabled={isBusy}
        onClick={() => void saveThen(() => navigate(customCardsRoutes.setWorkspace({ setId })))}
      >
        {t(shouldSave ? "customCards.editor.check.saveAndReturn" : "customCards.editor.check.backToSet")}
      </Button>
    ) : null;

  return (
    <div ref={editorRef} className="cc-editor">
      <EditorHeader
        setId={setId}
        setName={set.name}
        title={facts.name || t("customCards.name.unnamedCard")}
        displayId={displayId}
        saveState={getSaveState()}
        isSaveDisabled={isBusy}
        previousNumber={cardNumbers.filter((current) => current < shownNumber).at(-1)}
        nextNumber={nextNumber}
        navigate={guardNavigate}
        onDelete={assignedNumber === undefined ? undefined : () => setIsDeleting(true)}
        onSave={() => void save()}
      />
      {feedback}
      {saveError === undefined ? null : (
        <Alert tone="danger" title={t("customCards.editor.save.failedTitle")}>
          <p>
            {t(getCardEditorErrorKey(saveError))} {t("customCards.editor.save.kept")}
          </p>
        </Alert>
      )}
      <WizardSteps
        label={t("customCards.editor.steps")}
        steps={STEPS.map(({ value, labelKey }, index) => ({
          value,
          label: t(labelKey),
          isDone:
            index < stepIndex && checks.every((check) => check.step !== value || check.state === CheckState.DONE.value),
          hasProblem:
            (value === EditorStep.DETAILS.value && problems.length > 0) ||
            (value === EditorStep.ART.value && art.error !== undefined) ||
            (value === EditorStep.EFFECTS.value && status === ScriptStatus.INVALID.value),
        }))}
        value={step}
        onChange={openStep}
      />
      <div className="cc-editor-columns" data-design={isDetails || undefined}>
        <div className="cc-editor-step">
          {isDetails ? (
            <DetailsStep
              card={previewedCard}
              onOverflowsChange={setOverflows}
              onOpenPreview={() => setIsPreviewOpen(true)}
              onOpenArt={() => {
                if (artMode === CustomCardArtMode.NONE.value) {
                  setArtMode(CustomCardArtMode.FRAMED.value);
                }
                openStep(EditorStep.ART.value);
              }}
              onOpenInheritedArt={openInheritedArt}
              onOpenEffects={() => openStep(EditorStep.EFFECTS.value)}
              textSection={textSection}
              onSelectSection={setTextSection}
              facts={facts}
              displayId={displayId}
              cardNumber={shownNumber}
              isNumberTaken={isNumberTaken}
              onNumberChange={setChosenNumber}
              problems={problems}
              onChange={changeText}
            />
          ) : null}
          {step === EditorStep.ART.value ? (
            <ArtStep
              onOpenInheritedArt={openInheritedArt}
              artMode={artMode}
              cardArt={cardArt}
              onArtModeChange={setArtMode}
            />
          ) : null}
          {step === EditorStep.EFFECTS.value ? (
            <EffectsStep
              facts={printedFacts}
              problems={problems}
              script={script}
              status={status}
              usedSuggestion={usedSuggestion}
              confirmation={confirmation}
              onFactsChange={changeFacts}
              onTextChange={changeText}
              onScriptChange={setScript}
            />
          ) : null}
          {step === EditorStep.CHECK.value ? (
            <CheckStep checks={checks} onOpenStep={openStep}>
              {isWide ? finish : null}
              <Button
                variant="secondary"
                icon={Icons.Bot}
                disabled={isBusy || !isAutomatic}
                onClick={() => void saveThen(testWithBot)}
              >
                {t("customCards.editor.check.testBot")}
              </Button>
              <Button
                variant="ghost"
                icon={nextNumber ? Icons.ArrowRight : Icons.Plus}
                disabled={isBusy || (!nextNumber && !hasRoomForAnother)}
                onClick={() =>
                  void saveThen(() =>
                    nextNumber ? navigate(customCardsRoutes.editCard({ setId, cardNumber: nextNumber })) : onNewCard(),
                  )
                }
              >
                {t(nextNumber ? "customCards.editor.check.nextCard" : "customCards.editor.check.newCard")}
              </Button>
              {isAutomatic ? null : <p>{t("customCards.editor.check.testBotManual")}</p>}
            </CheckStep>
          ) : null}
          {(isWide || isDetails) && nextStep ? (
            <div className="cc-editor-steps">
              {previousStep ? (
                <Button variant="ghost" icon={Icons.ArrowLeft} onClick={() => openStep(previousStep.value)}>
                  {t(previousStep.labelKey)}
                </Button>
              ) : null}
              {advance}
            </div>
          ) : null}
        </div>
        {isWide && !isDetails ? (
          <aside className="cc-editor-preview" aria-label={t("customCards.editor.preview.title")}>
            <CardPreview
              card={previewedCard}
              isAutomatic={isAutomatic}
              sentences={sentences}
              onOverflowsChange={setOverflows}
            />
          </aside>
        ) : null}
      </div>
      {isWide || isDetails ? null : (
        <PreviewDock
          card={previewedCard}
          isAutomatic={isAutomatic}
          sentences={sentences}
          onOverflowsChange={setOverflows}
          onOpen={() => setIsPreviewOpen(true)}
        >
          {confirmation ? <ConfirmScriptButton {...confirmation} /> : null}
          {needsConfirmation ? null : advance}
          {finish ? <div className="cc-confirm">{finish}</div> : null}
        </PreviewDock>
      )}
      {isEditingInheritedArt && art.blob && canCropInheritedArt ? (
        <InheritedArtDialog
          art={art.blob}
          position={crop.inherited}
          onClose={() => setIsEditingInheritedArt(false)}
          onApply={(inherited) => {
            cardArt.setCrop({ ...crop, inherited });
            setIsEditingInheritedArt(false);
          }}
        />
      ) : null}
      {isPreviewOpen && (!isWide || isDetails) ? (
        <SheetDialog title={t("customCards.editor.preview.title")} onClose={() => setIsPreviewOpen(false)}>
          <CardPreview card={previewedCard} isAutomatic={isAutomatic} sentences={sentences} />
        </SheetDialog>
      ) : null}
      {isDeleting && assignedNumber !== undefined && savedVersion !== null ? (
        <ConfirmDialog
          title={t("customCards.editor.delete.title", {
            card: formatCustomCardDisplayId({ setCode, cardNumber: assignedNumber }),
          })}
          body={t("customCards.editor.delete.body")}
          confirmLabel={t("customCards.editor.delete.action")}
          cancelLabel={t("customCards.action.cancel")}
          onClose={() => setIsDeleting(false)}
          onConfirm={async () => {
            await customCardsApi.deleteCard({
              setId,
              cardNumber: assignedNumber,
              request: { expectedUpdatedAt: savedVersion },
            });
            scriptDraftStorage.write({ setId, cardNumber: assignedNumber });
            leaveGuard.set(undefined);
            navigate(customCardsRoutes.setWorkspace({ setId }));
          }}
        />
      ) : null}
      {isAsking ? (
        <LeaveDialog
          isSaving={isBusy}
          onStay={stay}
          onLeave={leave}
          onSave={() =>
            void save().then((isSaved) => {
              if (isSaved) {
                leave();
              } else {
                stay();
              }
            })
          }
        />
      ) : null}
    </div>
  );
}
