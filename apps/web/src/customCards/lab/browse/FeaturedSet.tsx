import { useId } from "react";
import type { CustomBuildCard } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/browse/browseSets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { set: CustomSetSummary };

const SHOWN_CARD_COUNT = 3;
const SHOWS_CARDS_QUERY = "(width >= 960px)";

function getHighestLevelCards(cards: readonly CustomBuildCard[]): CustomBuildCard[] {
  return [...cards]
    .sort((first, second) => (second.definition.level ?? 0) - (first.definition.level ?? 0))
    .slice(0, SHOWN_CARD_COUNT);
}

export function FeaturedSet({ set, navigate }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const { setId, name, colors, iconImageHash, authorName, description, latestBuild } = set;
  const showsCards = useMediaQuery(SHOWS_CARDS_QUERY);
  const { status, payload } = useCustomBuild(showsCards ? latestBuild : undefined);
  const cardCount = latestBuild.cardCount;
  const route = customCardsRoutes.setPage({ setId });
  return (
    <article className="cc-featured-set" aria-labelledby={titleId}>
      <SetCover set={set} />
      <div className="cc-featured-set__copy">
        <div className="cc-featured-set__title">
          <SetGlyph name={name} colors={colors} iconImageHash={iconImageHash} size="large" />
          <div>
            <h2 id={titleId}>
              <LabLink route={route} navigate={navigate}>
                {name}
              </LabLink>
            </h2>
            <p>
              <span>{t("customCards.set.byAuthor", { author: authorName })}</span>
              <span>
                {t(cardCount === 1 ? "customCards.set.cardCountOne" : "customCards.set.cardCountOther", {
                  count: cardCount,
                })}
              </span>
              <SetVersionTag build={latestBuild} />
            </p>
          </div>
        </div>
        {description ? <p className="cc-featured-set__summary">{description}</p> : null}
        <Button onClick={() => navigate(route)}>
          {t("customCards.action.openSet")}
          <Icons.ArrowRight size={16} />
        </Button>
      </div>
      {showsCards && status !== CustomBuildStatus.FAILED.value ? (
        <div className="cc-featured-set__cards" aria-hidden="true">
          {payload
            ? getHighestLevelCards(payload.cards).map(({ definition }) => (
                <CustomCardFace key={definition.cardId} cardId={definition.cardId} />
              ))
            : Array.from({ length: Math.min(SHOWN_CARD_COUNT, cardCount) }, (_, index) => <i key={index} />)}
        </div>
      ) : null}
    </article>
  );
}
