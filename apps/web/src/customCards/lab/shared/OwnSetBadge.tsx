import type { OwnCustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { SetVisibilityBadge } from "@/customCards/components/SetVisibilityBadge";
import { Icons } from "@/design/icons";
import { Badge } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { set: Pick<OwnCustomSetSummary, "visibility" | "listing" | "moderation"> };

export function OwnSetBadge({ set: { visibility, listing, moderation } }: Props) {
  const { t } = useTranslation();
  return moderation.state === CustomSetModerationState.BLOCKED.value ? (
    <Badge tone="danger">
      <Icons.Ban size={13} />
      {t("cardLab.mine.blocked")}
    </Badge>
  ) : (
    <SetVisibilityBadge visibility={visibility} listingStatus={listing.status} />
  );
}
