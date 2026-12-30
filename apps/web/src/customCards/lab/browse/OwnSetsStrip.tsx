import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { OwnCustomSetsResponse } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/chip.css";
import "@/customCards/lab/browse/ownSetsStrip.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  sets: OwnCustomSetsResponse["sets"];
  onNewSet?: () => void;
};

export function OwnSetsStrip({ sets, navigate, onNewSet }: Props) {
  const { t } = useTranslation();
  const count = customCardLimits.setsPerAccount;
  return (
    <section className="cc-own-strip" aria-label={t("cardLab.browse.yours")}>
      {sets.length > 0 ? (
        <>
          <span className="cc-own-strip__label" aria-hidden="true" data-full={onNewSet ? undefined : true}>
            {t("cardLab.browse.yours")}
          </span>
          <ul>
            {sets.map(({ setId, setCode, name }) => (
              <li key={setId} title={name}>
                <LabLink
                  className="cc-chip"
                  route={customCardsRoutes.setWorkspace({ setId })}
                  navigate={navigate}
                  label={name}
                >
                  {setCode}
                </LabLink>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {onNewSet ? (
        <Button
          className="cc-own-strip__new"
          variant="secondary"
          size="sm"
          icon={Icons.Plus}
          aria-label={t("cardLab.newSet")}
          onClick={onNewSet}
        >
          <span data-compact={sets.length > 0 || undefined}>{t("cardLab.newSet")}</span>
        </Button>
      ) : (
        <small title={t("cardLab.mine.full", { count })}>{t("cardLab.browse.limit", { count })}</small>
      )}
      <LabLink className="cc-text-link" route={customCardsRoutes.cardLab()} navigate={navigate}>
        {t("customCards.name.cardLab")}
        <Icons.ChevronRight size={16} />
      </LabLink>
    </section>
  );
}
