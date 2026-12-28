import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = {
  set: OwnCustomSet;
  customBuild: CustomBuildReference;
  onChanged: (set: OwnCustomSet) => void;
  onClose: () => void;
};

export function CoverDialog({ set, customBuild, onChanged, onClose }: Props) {
  const { t } = useTranslation();
  const { isPending, error, run } = useAction();
  const { setId, coverImageHash } = set;
  const cards = set.cards.filter(({ faceImageHash }) => faceImageHash !== null);
  const chooseCover = (hash: string | null) =>
    void run(async () => {
      onChanged(await customCardsApi.updateSet({ setId, request: { coverImageHash: hash } }));
      onClose();
    });
  return (
    <SheetDialog
      title={t("cardLab.workspace.coverChange")}
      onClose={onClose}
      footer={
        coverImageHash === null ? undefined : (
          <Button variant="secondary" disabled={isPending} onClick={() => chooseCover(null)}>
            {t("cardLab.workspace.coverNone")}
          </Button>
        )
      }
    >
      <ActionError error={error} />
      {cards.length === 0 ? <p>{t("cardLab.workspace.coverEmpty")}</p> : null}
      <div className="cc-cover-choices">
        {cards.map(({ cardNumber, facts, faceImageHash }) => (
          <button
            key={cardNumber}
            type="button"
            aria-pressed={faceImageHash === coverImageHash}
            aria-label={t("cardLab.workspace.coverUse", {
              name: facts.name || t("customCards.name.unnamedCard"),
            })}
            disabled={isPending}
            onClick={() => chooseCover(faceImageHash)}
          >
            <CustomCardFace cardId={formatCustomCardId({ ...customBuild, cardNumber })} />
          </button>
        ))}
      </div>
    </SheetDialog>
  );
}
