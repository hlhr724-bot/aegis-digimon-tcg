import { getDraftCropKey } from "@/customCards/editor/art/getDraftCropKey";
import { artCropStorage } from "@/customCards/editor/art/artCropStorage";
import { useRef, useState } from "react";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LeaveDialog } from "@/customCards/editor/leave/LeaveDialog";
import { useLeaveGuard } from "@/customCards/editor/leave/useLeaveGuard";
import { getRefusedSetDetails } from "@/customCards/lab/setDetails/getRefusedSetDetails";
import { getSetDetailsErrors } from "@/customCards/lab/setDetails/getSetDetailsErrors";
import type { SetDetails } from "@/customCards/lab/setDetails/SetDetails";
import { SetDetailsFields } from "@/customCards/lab/setDetails/SetDetailsFields";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { useAction } from "@/customCards/lab/shared/useAction";
import { CoverDialog } from "@/customCards/lab/workspace/CoverDialog";
import { SetSharing } from "@/customCards/lab/workspace/SetSharing";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  customBuild: CustomBuildReference;
  isLeaveGuarded: boolean;
  onChanged: (set: OwnCustomSet) => void;
  onSaved: () => void;
  onReload: () => Promise<void>;
  onDelete: () => void;
  onShow: () => void;
};

export function WorkspaceAbout({
  set,
  customBuild,
  navigate,
  isLeaveGuarded,
  onChanged,
  onSaved,
  onReload,
  onDelete,
  onShow,
}: Props) {
  const { t } = useTranslation();
  const formRef = useRef<HTMLFormElement>(null);
  const [baseline, setBaseline] = useState<SetDetails>({
    name: set.name,
    setCode: set.setCode,
    description: set.description,
  });
  const [details, setDetails] = useState(baseline);
  const [isChoosingCover, setIsChoosingCover] = useState(false);
  const { isPending, error, run } = useAction();
  const { setId, latestBuild } = set;
  const isCodeLocked = latestBuild !== null;
  const invalidDetails = getSetDetailsErrors(details);
  const refusedDetails = getRefusedSetDetails(error);
  const isDirty =
    details.setCode !== baseline.setCode ||
    details.name.trim() !== baseline.name.trim() ||
    details.description.trim() !== baseline.description.trim();
  const { isAsking, leave, stay } = useLeaveGuard({ isDirty: isDirty && isLeaveGuarded, navigate });

  async function saveDetails(onDone?: () => void): Promise<void> {
    const invalidField = (["name", "setCode"] as const).findIndex((field) => invalidDetails[field]);
    if (invalidField >= 0) {
      formRef.current?.querySelectorAll("input")[invalidField]?.focus();
      return;
    }
    await run(async () => {
      const { setCode, name, description } = details;
      const { invalidatedFaces, ...saved } = await customCardsApi.updateSet({
        setId,
        request: {
          expectedDetails: baseline,
          ...(name.trim() !== baseline.name && { name: name.trim() }),
          ...(description.trim() !== baseline.description && { description: description.trim() }),
          ...(!isCodeLocked && setCode !== baseline.setCode && { setCode }),
        },
      });
      for (const previous of invalidatedFaces ?? []) {
        const { cardNumber, faceImageHash } = previous;
        const card = saved.cards.find((entry) => entry.cardNumber === cardNumber);
        if (!card?.artImageHash) {
          continue;
        }
        const key = { setId, cardNumber, artImageHash: card.artImageHash };
        const crop = artCropStorage.read(faceImageHash ?? getDraftCropKey({ ...key, updatedAt: previous.updatedAt }));
        if (crop) {
          artCropStorage.write({ hash: getDraftCropKey({ ...key, updatedAt: card.updatedAt }), crop });
        }
      }
      setBaseline({ name: saved.name, setCode: saved.setCode, description: saved.description });
      onChanged(saved);
      onSaved();
      onDone?.();
    });
  }

  return (
    <div className="cc-about">
      <section>
        <h2>{t("cardLab.workspace.basics")}</h2>
        <p>{t("cardLab.workspace.basicsHint")}</p>
        <form
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void saveDetails();
          }}
        >
          <SetDetailsFields
            details={details}
            errors={{ ...refusedDetails, ...invalidDetails }}
            isCodeLocked={isCodeLocked}
            onChange={(change) => setDetails((current) => ({ ...current, ...change }))}
          />
          {refusedDetails.name || refusedDetails.setCode ? null : <ActionError error={error} />}
          <Button type="submit" disabled={isPending}>
            {t(isPending ? "customCards.status.saving" : "customCards.action.save")}
          </Button>
        </form>
      </section>
      <section>
        <h2>{t("cardLab.workspace.cover")}</h2>
        <SetCover set={set} />
        <div className="cc-about__row">
          <p>{t("cardLab.workspace.coverHint")}</p>
          <Button variant="secondary" size="sm" onClick={() => setIsChoosingCover(true)}>
            {t("cardLab.workspace.coverChange")}
          </Button>
        </div>
      </section>
      <section>
        <h2>{t("cardLab.share.title")}</h2>
        <SetSharing set={set} onChanged={onChanged} onReload={onReload} />
      </section>
      <footer className="cc-about__row">
        <p>{t("cardLab.workspace.deleteSetHint", { count: customCardLimits.setsPerAccount })}</p>
        <Button variant="danger" icon={Icons.Trash} onClick={onDelete}>
          {t("cardLab.workspace.deleteSet")}
        </Button>
      </footer>
      {isChoosingCover ? (
        <CoverDialog
          set={set}
          customBuild={customBuild}
          onChanged={onChanged}
          onClose={() => setIsChoosingCover(false)}
        />
      ) : null}
      {isAsking ? (
        <LeaveDialog
          isSaving={isPending}
          onStay={stay}
          onLeave={leave}
          onSave={() => {
            onShow();
            void saveDetails(leave).then(stay);
          }}
        />
      ) : null}
    </div>
  );
}
