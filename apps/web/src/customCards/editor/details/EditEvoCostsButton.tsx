import type { EvoCost } from "@aegis/shared/cards/types";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { getEvoRingLayout } from "@/customCards/face/getEvoRingLayout";
import { groupEvoCosts } from "@/customCards/face/groupEvoCosts";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { costs: readonly EvoCost[]; effectTop: number; onOpen: () => void };

export function EditEvoCostsButton({ costs, effectTop, onOpen }: Props) {
  const { t } = useTranslation();
  const title = t("customCards.editor.evo.title");
  const { evoTop, width, height } = customCardTemplateMetrics;
  const layout = getEvoRingLayout({ groups: groupEvoCosts(costs), effectTop });
  const lastRing = layout.at(-1)?.ring;
  const stackHeight = lastRing ? lastRing.y + lastRing.height - evoTop : 0;
  const pencil = (
    <span className="cc-edit-dot">
      <Icons.Pencil size={12} />
    </span>
  );

  return (
    <button
      className="cc-face-action cc-face-evo"
      data-filled={lastRing ? true : undefined}
      style={lastRing ? { top: (evoTop / height) * 100 + "%", height: (stackHeight / height) * 100 + "%" } : undefined}
      type="button"
      title={title}
      aria-label={t("customCards.editor.design.edit", { field: title })}
      onClick={onOpen}
    >
      {lastRing ? (
        <>
          {layout[0]?.strip ? null : pencil}
          {layout.map(({ group, strip }, index) =>
            strip ? (
              <span
                key={group.level}
                className="cc-face-evo-strip"
                style={{
                  left: `calc(${(strip.x / width) * 100}cqi - var(--cc-evo-left))`,
                  top: ((strip.y - evoTop) / stackHeight) * 100 + "%",
                  height: (strip.height / stackHeight) * 100 + "%",
                  width: (strip.width / width) * 100 + "cqi",
                }}
              >
                {index === 0 ? pencil : null}
              </span>
            ) : null,
          )}
        </>
      ) : (
        <>
          <Icons.Plus size={14} />
          {t("game.fate.digivolve")}
        </>
      )}
    </button>
  );
}
