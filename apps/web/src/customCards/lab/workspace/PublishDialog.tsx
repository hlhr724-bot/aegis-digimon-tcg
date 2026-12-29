import { useId, useState } from "react";
import type { CustomPublishBlocker } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { WizardSteps } from "@/customCards/components/WizardSteps";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { hasCustomCardsError } from "@/customCards/lab/shared/hasCustomCardsError";
import { hasDraftChanges } from "@/customCards/lab/shared/hasDraftChanges";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useAction } from "@/customCards/lab/shared/useAction";
import { BlockerList } from "@/customCards/lab/workspace/BlockerList";
import { focusElement } from "@/customCards/lab/workspace/focusElement";
import { getNextVersion } from "@/customCards/lab/workspace/getNextVersion";
import { ManualCardsNote } from "@/customCards/lab/workspace/ManualCardsNote";
import { PublishStep } from "@/customCards/lab/workspace/PublishStep";
import { SetSharing } from "@/customCards/lab/workspace/SetSharing";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  onChanged: (set: OwnCustomSet) => void;
  onReload: () => Promise<void>;
  onClose: () => void;
};

export function PublishDialog({ set, navigate, onChanged, onReload, onClose }: Props) {
  const { t } = useTranslation();
  const notesId = useId();
  const [step, setStep] = useState<PublishStep>(PublishStep.CHECK.value);
  const [notes, setNotes] = useState("");
  const [refusedBlockers, setRefusedBlockers] = useState<CustomPublishBlocker[]>();
  const [publishedVersion, setPublishedVersion] = useState<number>();
  const [reviewedUpdatedAt, setReviewedUpdatedAt] = useState(set.updatedAt);
  const [hasSetChanged, setHasSetChanged] = useState(false);
  const [refreshError, setRefreshError] = useState<unknown>();
  const { isPending, error, run } = useAction();
  const version = publishedVersion ?? getNextVersion(set);
  const blockers = refusedBlockers ?? set.publishBlockers;
  const isDone = step === PublishStep.DONE.value;
  const isUnchanged = !isDone && !hasDraftChanges(set);
  const canContinue = blockers.length === 0 && !isUnchanged && refreshError === undefined;

  function openStep(next: PublishStep) {
    const isReachable = next === PublishStep.CHECK.value || (next === PublishStep.NOTES.value && canContinue);
    if (!isDone && !isPending && isReachable && next !== step) {
      setReviewedUpdatedAt(set.updatedAt);
      setHasSetChanged(false);
      setStep(next);
    }
  }

  async function checkChangedSet() {
    try {
      onChanged(await customCardsApi.getMySet({ setId: set.setId }));
      setRefreshError(undefined);
    } catch (failure) {
      setRefreshError(failure);
    }
    setRefusedBlockers(undefined);
    setHasSetChanged(true);
    setStep(PublishStep.CHECK.value);
  }

  async function createVersion() {
    const result = await customCardsApi.createBuild({
      setId: set.setId,
      request: { kind: CustomBuildKind.PUBLISHED.value, notes: notes.trim(), expectedUpdatedAt: reviewedUpdatedAt },
    });
    if (!result.ok) {
      setRefusedBlockers(result.blockers);
      setStep(PublishStep.CHECK.value);
      return;
    }
    setPublishedVersion(result.build.version ?? version);
    await onReload();
    setStep(PublishStep.DONE.value);
  }

  const publishSet = () =>
    void run(async () => {
      try {
        await createVersion();
      } catch (failure) {
        if (!hasCustomCardsError({ error: failure, code: CustomCardsError.SET_CHANGED.value })) {
          throw failure;
        }
        await checkChangedSet();
      }
    });

  return (
    <SheetDialog
      eyebrow={set.name}
      title={t("cardLab.workspace.publish", { version })}
      closeOnBackdrop={!notes || isDone}
      onClose={onClose}
      footer={
        <>
          {isDone ? null : (
            <Button
              variant="ghost"
              disabled={isPending}
              onClick={step === PublishStep.CHECK.value ? onClose : () => openStep(PublishStep.CHECK.value)}
            >
              {t(step === PublishStep.CHECK.value ? "customCards.action.cancel" : "customCards.action.back")}
            </Button>
          )}
          {step === PublishStep.CHECK.value ? (
            <Button disabled={!canContinue} onClick={() => openStep(PublishStep.NOTES.value)}>
              {t("customCards.action.next")}
            </Button>
          ) : null}
          {step === PublishStep.NOTES.value ? (
            <Button icon={Icons.Upload} disabled={isPending} onClick={publishSet}>
              {isPending ? t("cardLab.publish.publishing") : t("cardLab.workspace.publish", { version })}
            </Button>
          ) : null}
          {isDone ? <Button onClick={onClose}>{t("cardLab.publish.close")}</Button> : null}
        </>
      }
    >
      <WizardSteps
        label={t("cardLab.publish.steps")}
        value={step}
        onChange={openStep}
        steps={[
          {
            value: PublishStep.CHECK.value,
            label: t("cardLab.publish.stepCheck"),
            hasProblem: !isDone && !isPending && !canContinue,
          },
          { value: PublishStep.NOTES.value, label: t("cardLab.publish.stepNotes") },
          { value: PublishStep.DONE.value, label: t("cardLab.publish.stepDone") },
        ]}
      />
      {step === PublishStep.CHECK.value && refreshError !== undefined ? (
        <div ref={focusElement} tabIndex={-1}>
          <LoadFailure
            title={t("cardLab.refreshFailed")}
            error={refreshError}
            onRetry={() => void run(checkChangedSet)}
          />
        </div>
      ) : null}
      {step === PublishStep.CHECK.value && refreshError === undefined ? (
        <div className="cc-publish">
          {hasSetChanged && !isUnchanged ? (
            <div ref={focusElement} tabIndex={-1}>
              <Alert tone="warning">{t("cardLab.publish.setChanged")}</Alert>
            </div>
          ) : null}
          {isUnchanged ? (
            <p ref={hasSetChanged ? focusElement : undefined} tabIndex={-1}>
              {t("cardLab.publish.nothing", { version: set.latestBuild?.version ?? 1 })}
            </p>
          ) : (
            <h3 ref={refusedBlockers ? focusElement : undefined} tabIndex={-1} data-ready={canContinue || undefined}>
              {canContinue ? <Icons.CircleCheck size={18} /> : <Icons.CircleAlert size={18} />}
              {t(canContinue ? "cardLab.publish.checksPassed" : "cardLab.publish.checking")}
            </h3>
          )}
          {blockers.length > 0 ? <BlockerList set={set} blockers={blockers} navigate={navigate} /> : null}
          <ManualCardsNote set={set} />
        </div>
      ) : null}
      {step === PublishStep.NOTES.value ? (
        <div className="cc-publish">
          <p>{t("cardLab.publish.lead")}</p>
          <div className="aegis-field">
            <label className="aegis-field__label" htmlFor={notesId}>
              {t("cardLab.publish.notes")}
            </label>
            <textarea
              id={notesId}
              ref={focusElement}
              className="aegis-field__control"
              rows={4}
              maxLength={customCardLimits.buildNotesMaxLength}
              aria-describedby={`${notesId}-hint`}
              placeholder={t("cardLab.publish.notesPlaceholder")}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <span id={`${notesId}-hint`} className="aegis-field__message">
              {t("cardLab.publish.notesHint")}
            </span>
          </div>
          <ActionError error={error} />
        </div>
      ) : null}
      {isDone ? (
        <div className="cc-publish">
          <h3 ref={focusElement} tabIndex={-1} data-ready>
            <Icons.CircleCheck size={18} />
            {t("cardLab.publish.done", { version })}
          </h3>
          <SetSharing set={set} onChanged={onChanged} onReload={onReload} />
        </div>
      ) : null}
    </SheetDialog>
  );
}
