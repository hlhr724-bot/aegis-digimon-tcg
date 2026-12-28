import { Button, type ButtonSize } from "../../../design/primitives";
import { Icons } from "../../../design/icons";
import { useTranslation } from "../../../i18n";
import { recordViewBoardOrigin } from "@/game/overlay/choice/recordViewBoardOrigin";

type Params = { onOpenBoard: () => void; size?: ButtonSize };

export function DecisionViewBoardButton({ onOpenBoard, size = "lg" }: Params) {
  const { t } = useTranslation();
  return (
    <Button
      className="decision-overlay__view-board"
      size={size}
      variant="ghost"
      icon={Icons.Map}
      onClick={(event) => {
        recordViewBoardOrigin({ element: event.currentTarget });
        onOpenBoard();
      }}
    >
      <span className="decision-overlay__view-board-label">{t("overlay.viewBoard")}</span>
    </Button>
  );
}
