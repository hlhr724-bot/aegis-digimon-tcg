import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type { OwnCustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { canShareSet } from "@/customCards/lab/shared/canShareSet";
import { hasDraftChanges } from "@/customCards/lab/shared/hasDraftChanges";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { OwnSetBadge } from "@/customCards/lab/shared/OwnSetBadge";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button, type ButtonVariant } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { CopyLinkButton } from "@/screens/CopyLinkButton";
import "@/customCards/lab/mine/mySets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { set: OwnCustomSetSummary; editVariant: ButtonVariant };

export function OwnSetCard({ set, editVariant, navigate }: Props) {
  const { t } = useTranslation();
  const { setId, name, colors, cardCount, listing, moderation } = set;
  const version = set.latestBuild?.version ?? null;
  const isEdited = hasDraftChanges(set);
  const workspace = customCardsRoutes.setWorkspace({ setId });
  return (
    <article className="cc-own-set">
      <SetCover set={set} />
      <div className="cc-own-set__copy">
        <div className="cc-own-set__title">
          <SetGlyph name={name} colors={colors} />
          <h3>
            <LabLink route={workspace} navigate={navigate}>
              {name}
            </LabLink>
          </h3>
          <OwnSetBadge set={set} />
        </div>
        <p>{t("cardLab.mine.cardsUsed", { count: cardCount, limit: customCardLimits.cardsPerSet })}</p>
        {version === null ? (
          <p>{t("cardLab.mine.notPublished")}</p>
        ) : (
          <>
            <p>{t("cardLab.mine.published", { version })}</p>
            <p data-edited={isEdited || undefined}>
              {t(isEdited ? "cardLab.mine.edited" : "cardLab.mine.notEdited", { version })}
            </p>
          </>
        )}
        {moderation.state === CustomSetModerationState.BLOCKED.value ? (
          <p data-problem>
            {moderation.note
              ? t("cardLab.workspace.staffNote", { note: moderation.note })
              : t("cardLab.workspace.blockedBody")}
          </p>
        ) : null}
        {listing.status === CustomListingStatus.REJECTED.value ? <p>{t("cardLab.mine.notListed")}</p> : null}
      </div>
      <div className="cc-own-set__actions">
        <Button
          variant={editVariant}
          icon={Icons.Pencil}
          aria-label={`${t("cardLab.set.edit")}: ${name}`}
          onClick={() => navigate(workspace)}
        >
          {t("cardLab.set.edit")}
        </Button>
        {canShareSet(set) ? <CopyLinkButton route={customCardsRoutes.setPage({ setId })} /> : null}
      </div>
    </article>
  );
}
