import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";
import { Alert } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { error: unknown };

export function ActionError({ error }: Props) {
  const { t } = useTranslation();
  return error === undefined ? null : <Alert tone="danger">{t(getCustomCardsErrorKey(error))}</Alert>;
}
