import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { PageHeader } from "@/design/PageHeader";
import { useTranslation } from "@/i18n/useTranslation";

type Props = CustomCardsScreenProps & { setId: string; cardNumber?: number };

export function CardEditorScreen(_props: Props) {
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
