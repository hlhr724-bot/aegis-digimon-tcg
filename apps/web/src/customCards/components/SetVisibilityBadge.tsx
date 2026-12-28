import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { Icons, type IconComponent } from "@/design/icons";
import { Badge } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardLabels.css";

type Props = { visibility: CustomSetVisibility; listingStatus?: CustomListingStatus };

const LABELS: Record<CustomSetVisibility, { labelKey: TranslationKey; icon: IconComponent }> = {
  [CustomSetVisibility.DRAFT.value]: { labelKey: "customCards.status.draft", icon: Icons.Pencil },
  [CustomSetVisibility.UNLISTED.value]: { labelKey: "customCards.status.unlisted", icon: Icons.Link2 },
  [CustomSetVisibility.LISTED.value]: { labelKey: "customCards.status.listed", icon: Icons.Globe },
};

export function SetVisibilityBadge({ visibility, listingStatus }: Props) {
  const { t } = useTranslation();
  const isListed = visibility === CustomSetVisibility.LISTED.value;
  if (!isListed && listingStatus === CustomListingStatus.PENDING.value) {
    return (
      <Badge className="cc-visibility-badge" tone="primary">
        <Icons.Clock size={13} />
        {t("customCards.status.inReview")}
      </Badge>
    );
  }
  const { labelKey, icon: Icon } = LABELS[visibility];
  return (
    <Badge className="cc-visibility-badge" tone={isListed ? "success" : "neutral"}>
      <Icon size={13} />
      {t(labelKey)}
    </Badge>
  );
}
