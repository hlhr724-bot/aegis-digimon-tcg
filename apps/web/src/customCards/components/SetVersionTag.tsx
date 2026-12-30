import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardLabels.css";

type Props = {
  build: Pick<CustomBuildSummary, "build" | "version"> | null;
  locked?: boolean;
};

export function SetVersionTag({ build, locked = false }: Props) {
  const { t } = useTranslation();
  const version = build?.version ?? null;
  let label = t("customCards.status.draft");
  if (version !== null) {
    label = t("customCards.set.version", { version });
  } else if (build) {
    label = t("customCards.set.preview", { build: build.build });
  }
  return (
    <span className="cc-version-tag">
      {locked ? <Icons.Lock size={12} /> : null}
      {label}
    </span>
  );
}
