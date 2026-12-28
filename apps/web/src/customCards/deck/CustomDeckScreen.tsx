import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import type { CustomDeckTarget } from "@/customCards/navigation/CustomCardsRoute";
import { PageHeader } from "@/design/PageHeader";
import { useTranslation } from "@/i18n/useTranslation";

type Props = CustomCardsScreenProps & { target: CustomDeckTarget };

export function CustomDeckScreen(_props: Props) {
  const { t } = useTranslation();
  return (
    <main className="aegis-page">
      <div className="aegis-page__wrap">
        <PageHeader title={t("customCards.name.cardLab")} />
        <div className="aegis-page__body" />
      </div>
    </main>
  );
}
