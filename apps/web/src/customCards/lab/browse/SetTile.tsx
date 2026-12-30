import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { SetColorDots } from "@/customCards/lab/shared/SetColorDots";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/browse/browseSets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { set: CustomSetSummary };

export function SetTile({ set, navigate }: Props) {
  const { t } = useTranslation();
  const { setId, name, colors, iconImageHash, authorName, setCode, description, latestBuild } = set;
  const { cardCount, manualCount } = latestBuild;
  return (
    <article className="cc-set-tile">
      <SetCover set={set} />
      <div className="cc-set-tile__body">
        <div className="cc-set-tile__title">
          <SetGlyph name={name} colors={colors} iconImageHash={iconImageHash} />
          <div>
            <h3>
              <LabLink route={customCardsRoutes.setPage({ setId })} navigate={navigate}>
                {name}
              </LabLink>
            </h3>
            <small>{t("customCards.set.byAuthor", { author: authorName })}</small>
          </div>
        </div>
        {description ? <p>{description}</p> : null}
        <div className="cc-set-tile__facts">
          <SetColorDots colors={colors} />
          <code>{setCode}</code>
          <SetVersionTag build={latestBuild} />
          <span>
            {t(cardCount === 1 ? "customCards.set.cardCountOne" : "customCards.set.cardCountOther", {
              count: cardCount,
            })}
          </span>
          <span>
            {manualCount === 0
              ? t("customCards.set.allScripted")
              : t("customCards.set.manualCount", { count: manualCount })}
          </span>
        </div>
      </div>
    </article>
  );
}
