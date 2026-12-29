import { getDraftCropKey } from "@/customCards/editor/art/getDraftCropKey";
import { artCropStorage } from "@/customCards/editor/art/artCropStorage";
import { useRef, useState, type FormEvent } from "react";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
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

type Props = {
  set: OwnCustomSet;
  customBuild: CustomBuildReference;
  onChanged: (set: OwnCustomSet) => void;
  onSaved: () => void;
  onReload: () => Promise<void>;
  onDelete: () => void;
};

export function WorkspaceAbout({ set, customBuild, onChanged, onSaved, onReload, onDelete }: Props) {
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

  function saveDetails(event: FormEvent) {
    event.preventDefault();
    const invalidField = (["name", "setCode"] as const).findIndex((field) => invalidDetails[field]);
    if (invalidField >= 0) {
      formRef.current?.querySelectorAll("input")[invalidField]?.focus();
      return;
    }
    void run(async () => {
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
    });
  }

  return (
    <div className="cc-about">
      <section>
        <h2>{t("cardLab.workspace.basics")}</h2>
        <p>{t("cardLab.workspace.basicsHint")}</p>
        <form ref={formRef} noValidate onSubmit={saveDetails}>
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
    </div>
  );
}
