import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n";
import type { FieldMove } from "@/game/fieldOrder/FieldMove";
import { useFieldOrderTip } from "@/game/fieldOrder/useFieldOrderTip";
import "@/game/fieldOrder/fieldOrderHint.css";

export function FieldMoveButtons({ move }: { move: FieldMove }) {
  const { t } = useTranslation();
  const tip = useFieldOrderTip();
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        icon={Icons.ArrowLeft}
        disabled={!move.onMoveLeft}
        onClick={move.onMoveLeft}
      >
        {t("overlay.moveLeft")}
      </Button>
      <Button
        size="sm"
        variant="secondary"
        icon={Icons.ArrowRight}
        disabled={!move.onMoveRight}
        onClick={move.onMoveRight}
      >
        {t("overlay.moveRight")}
      </Button>
      <p className="field-move-tip">{tip}</p>
    </>
  );
}
