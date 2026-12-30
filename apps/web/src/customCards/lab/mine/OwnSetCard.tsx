import { canAddCustomCard } from "@aegis/shared/customCards/canAddCustomCard";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type { OwnCustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { canShareSet } from "@/customCards/lab/shared/canShareSet";
import { formatLabDate } from "@/customCards/lab/shared/formatLabDate";
import { hasDraftChanges } from "@/customCards/lab/shared/hasDraftChanges";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { OwnSetBadge } from "@/customCards/lab/shared/OwnSetBadge";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { CopyLinkButton } from "@/screens/CopyLinkButton";
import "@/customCards/lab/mine/mySets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { set: OwnCustomSetSummary };

export function OwnSetCard({ set, navigate }: Props) {
  const { t, locale } = useTranslation();
  const { setId, setCode, name, colors, iconImageHash, cardCount, listing, moderation, updatedAt } = set;
  const version = set.latestBuild?.version ?? null;
  const isBlocked = moderation.state === CustomSetModerationState.BLOCKED.value;
  const workspace = customCardsRoutes.setWorkspace({ setId });
  const openLabel = t(isBlocked ? "customCards.action.openSet" : "cardLab.set.edit");
  return (
    <article className="cc-own-set">
      <SetCover set={set} />
      <div className="cc-own-set__copy">
        <div className="cc-own-set__marks">
          <SetGlyph name={name} colors={colors} iconImageHash={iconImageHash} size="small" />
          <strong>{setCode}</strong>
          <OwnSetBadge set={set} />
          {version === null ? (
            <span className="aegis-sr-only">{t("cardLab.mine.notPublished")}</span>
          ) : (
            <span>{t("cardLab.mine.published", { version })}</span>
          )}
        </div>
        <h2>
          <LabLink route={workspace} navigate={navigate}>
            {name}
          </LabLink>
        </h2>
        <div className="cc-own-set__meta">
          <span>
            <Icons.Cards size={16} />
            {t("cardLab.mine.cardsUsed", { count: cardCount, limit: customCardLimits.cardsPerSet })}
          </span>
          <span>
            {version === null
              ? t("customCards.set.updated", { date: formatLabDate({ timestamp: updatedAt, locale }) })
              : t(hasDraftChanges(set) ? "cardLab.mine.edited" : "cardLab.mine.notEdited", { version })}
          </span>
        </div>
        {isBlocked ? (
          <p>
            {moderation.note
              ? t("cardLab.workspace.staffNote", { note: moderation.note })
              : t("cardLab.workspace.blockedBody")}
          </p>
        ) : null}
        {listing.status === CustomListingStatus.REJECTED.value ? <p>{t("cardLab.mine.notListed")}</p> : null}
      </div>
      <div className="cc-own-set__actions">
        <Button
          icon={isBlocked ? Icons.Folder : Icons.Pencil}
          aria-label={`${openLabel}: ${name}`}
          onClick={() => navigate(workspace)}
        >
          {openLabel}
        </Button>
        {!isBlocked && canAddCustomCard(set) ? (
          <Button
            variant="secondary"
            icon={Icons.Plus}
            aria-label={`${t("cardLab.workspace.addCard")}: ${name}`}
            onClick={() => navigate(customCardsRoutes.newCard({ setId }))}
          >
            {t("cardLab.workspace.addCard")}
          </Button>
        ) : null}
        {canShareSet(set) ? <CopyLinkButton route={customCardsRoutes.setPage({ setId })} /> : null}
      </div>
    </article>
  );
}
