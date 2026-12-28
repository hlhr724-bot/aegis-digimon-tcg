import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { useTranslation } from "@/i18n/useTranslation";

export function BrowseSetsScreen(_props: CustomCardsScreenProps) {
  const { t } = useTranslation();
  return <h2>{t("customCards.name.browseSets")}</h2>;
}
