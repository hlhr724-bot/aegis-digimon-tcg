import type { ReactNode } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { PlaySetDetails } from "@/customCards/play/PlaySetDetails";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  setName: string;
  setPicker: ReactNode;
  details: PlaySetDetails | undefined;
  payload: CustomBuildPayload | undefined;
  build: number | undefined;
  onBuildChange: (build: number) => void;
};

export function PlaySetHeader({ setName, setPicker, details, payload, build, onBuildChange, navigate }: Props) {
  const { t } = useTranslation();
  const name = details?.name ?? setName;
  const version = payload ?? details?.builds.find((candidate) => candidate.build === build);
  const hasVersions = details && details.builds.length > 1;
  return (
    <header className="cc-play-set">
      <div className="cc-play-set__eyebrow">
        <SetGlyph name={name} colors={details?.colors ?? []} size="small" />
        {t("customCards.play.set")}
        {version || hasVersions ? (
          <span className="cc-play-picker">
            {version ? <SetVersionTag build={version} /> : t("customCards.play.version")}
            {hasVersions ? (
              <>
                <Icons.ChevronDown size={14} />
                <select
                  aria-label={t("customCards.play.version")}
                  value={build}
                  onChange={(event) => onBuildChange(Number(event.target.value))}
                >
                  {details.builds.map((candidate) => (
                    <option key={candidate.build} value={candidate.build}>
                      {candidate.version === null
                        ? t("customCards.set.preview", { build: candidate.build })
                        : t("customCards.set.version", { version: candidate.version })}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
          </span>
        ) : null}
      </div>
      <h2 className="cc-play-picker">
        {name}
        {setPicker ? <Icons.ChevronDown size={22} /> : null}
        {setPicker}
      </h2>
      {details ? (
        <div className="cc-play-set__meta">
          <span>{t("customCards.set.byAuthor", { author: details.authorName })}</span>
          {build !== undefined ? (
            <LabLink route={customCardsRoutes.setPage({ setId: details.setId })} navigate={navigate}>
              {t("customCards.action.openSet")} <Icons.ArrowRight size={15} />
            </LabLink>
          ) : null}
        </div>
      ) : null}
      <div className="cc-play-set__cards" aria-hidden="true">
        {payload?.cards.slice(0, 3).map(({ definition }) => (
          <CustomCardFace key={definition.cardId} cardId={definition.cardId} />
        ))}
      </div>
    </header>
  );
}
