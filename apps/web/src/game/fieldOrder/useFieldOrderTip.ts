import { COARSE_POINTER_QUERY, useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n";

export function useFieldOrderTip(): string {
  const { t } = useTranslation();
  const coarsePointer = useMediaQuery(COARSE_POINTER_QUERY);
  return t(coarsePointer ? "game.fieldOrder.touchTip" : "game.fieldOrder.dragTip");
}
