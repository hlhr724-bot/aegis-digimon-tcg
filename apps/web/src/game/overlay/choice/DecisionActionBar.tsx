import { Children, type ReactNode } from "react";
import { Button } from "@/design/primitives";
import { Icons } from "@/design/icons";
import { PHONE_PROMPT_QUERY, useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n/useTranslation";
import { recordViewBoardOrigin } from "@/game/overlay/choice/recordViewBoardOrigin";

type Params = {
  onOpenBoard?: () => void;
  boardLabel?: string;
  options?: ReactNode;
  secondary?: ReactNode;
  primary?: ReactNode;
  desktop: ReactNode;
};

export function DecisionActionBar({ onOpenBoard, boardLabel, options, secondary, primary, desktop }: Params) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_PROMPT_QUERY);
  if (!phone || !onOpenBoard) {
    return desktop;
  }
  const label = boardLabel ?? t("overlay.viewBoard");
  return (
    <div className="decision-action-bar" data-options={Children.toArray(options).length > 1 || undefined}>
      {primary}
      {options}
      <Button
        className="decision-action-bar__board"
        size="lg"
        variant="ghost"
        icon={Icons.Map}
        aria-label={label}
        title={label}
        onClick={(event) => {
          recordViewBoardOrigin({ element: event.currentTarget });
          onOpenBoard();
        }}
      >
        {primary || secondary || options ? undefined : label}
      </Button>
      {secondary}
    </div>
  );
}
