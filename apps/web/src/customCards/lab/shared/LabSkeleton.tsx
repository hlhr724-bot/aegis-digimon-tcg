import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = { shape: "tiles" | "page" | "rows" };

const BLOCK_COUNTS = { tiles: 3, page: 1, rows: 2 } as const;

export function LabSkeleton({ shape }: Props) {
  const { t } = useTranslation();
  return (
    <div className="cc-lab-skeleton" data-shape={shape} role="status" aria-label={t("common.loading")}>
      {Array.from({ length: BLOCK_COUNTS[shape] }, (_, index) => (
        <i key={index} />
      ))}
    </div>
  );
}
