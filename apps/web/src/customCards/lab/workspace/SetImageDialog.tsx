import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { Button } from "@/design/primitives";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

const TEXT_KEYS = {
  coverImageHash: {
    title: "cardLab.workspace.coverChange",
    reset: "cardLab.workspace.coverNone",
    use: "cardLab.workspace.coverUse",
  },
  iconImageHash: {
    title: "cardLab.workspace.iconChange",
    reset: "cardLab.workspace.iconNone",
    use: "cardLab.workspace.iconUse",
  },
} as const;

export type SetImageField = keyof typeof TEXT_KEYS;

type Props = {
  field: SetImageField;
  set: OwnCustomSet;
  customBuild: CustomBuildReference;
  onChanged: (set: OwnCustomSet) => void;
  onClose: () => void;
};

export function SetImageDialog({ field, set, customBuild, onChanged, onClose }: Props) {
  const { t } = useTranslation();
  const { isPending, error, run } = useAction();
  const { setId, name, colors, [field]: chosenHash } = set;
  const textKeys = TEXT_KEYS[field];
  const cards = set.cards.filter(({ faceImageHash }) => faceImageHash !== null);
  const chooseImage = (hash: string | null) =>
    void run(async () => {
      onChanged(await customCardsApi.updateSet({ setId, request: { [field]: hash } }));
      onClose();
    });
  return (
    <SheetDialog
      title={t(textKeys.title)}
      onClose={onClose}
      footer={
        chosenHash === null ? undefined : (
          <Button variant="secondary" disabled={isPending} onClick={() => chooseImage(null)}>
            {t(textKeys.reset)}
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
            aria-pressed={faceImageHash === chosenHash}
            aria-label={t(textKeys.use, {
              name: facts.name || t("customCards.name.unnamedCard"),
            })}
            disabled={isPending}
            onClick={() => chooseImage(faceImageHash)}
          >
            {field === "iconImageHash" ? (
              <SetGlyph name={name} colors={colors} iconImageHash={faceImageHash} size="fluid" />
            ) : (
              <CustomCardFace cardId={formatCustomCardId({ ...customBuild, cardNumber })} />
            )}
          </button>
        ))}
      </div>
    </SheetDialog>
  );
}
