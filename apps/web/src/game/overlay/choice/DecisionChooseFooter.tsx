import type { DecisionRequest, DecisionResponse } from "@aegis/shared";
import { Button } from "../../../design/primitives";
import { useTranslation } from "../../../i18n";
import { DecisionActionBar } from "@/game/overlay/choice/DecisionActionBar";
import { choiceLabel } from "./decisionChoiceLabels";
import { DecisionViewBoardButton } from "./DecisionViewBoardButton";

export function DecisionChooseFooter({
  choices,
  declineIndex,
  topBottomZone,
  onRespond,
  onOpenBoard,
}: {
  choices: readonly string[];
  /** The entry that declines the optional effect; it renders last, apart from the options. */
  declineIndex?: number;
  topBottomZone?: NonNullable<DecisionRequest["options"]>["topBottomZone"];
  onRespond: (response: DecisionResponse) => void;
  onOpenBoard: () => void;
}) {
  const { t } = useTranslation();
  const hasDecline = declineIndex !== undefined && declineIndex >= 0 && declineIndex < choices.length;
  const optionVariant = choices.length - (hasDecline ? 1 : 0) > 1 ? "secondary" : "primary";
  const options = choices.map((label, i) =>
    hasDecline && i === declineIndex ? null : (
      <Button
        key={i}
        full
        size="lg"
        variant={optionVariant}
        onClick={() => onRespond({ kind: "chooseOption", optionIndex: i })}
      >
        {choiceLabel({ choice: label, t, topBottomZone })}
      </Button>
    ),
  );
  const decline = hasDecline ? (
    <Button
      full
      size="lg"
      variant="ghost"
      onClick={() => onRespond({ kind: "chooseOption", optionIndex: declineIndex })}
    >
      {t("overlay.notUse")}
    </Button>
  ) : null;
  return (
    <DecisionActionBar
      onOpenBoard={onOpenBoard}
      options={options}
      secondary={decline}
      desktop={
        <div className="decision-overlay__footer decision-overlay__choices">
          {options}
          {decline}
          <DecisionViewBoardButton onOpenBoard={onOpenBoard} />
        </div>
      }
    />
  );
}
