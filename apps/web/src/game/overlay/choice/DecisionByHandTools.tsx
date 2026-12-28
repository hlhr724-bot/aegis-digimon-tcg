import type { DecisionResponse } from "@aegis/shared";
import { Button } from "@/design/primitives";
import { DecisionActionBar } from "@/game/overlay/choice/DecisionActionBar";
import { DecisionViewBoardButton } from "@/game/overlay/choice/DecisionViewBoardButton";
import { getByHandToolLabel } from "@/game/overlay/choice/getByHandToolLabel";
import { useTranslation } from "@/i18n/useTranslation";
import "@/game/overlay/choice/decisionByHandTools.css";

type Props = {
  choices: readonly string[];
  doneIndex: number;
  onRespond: (response: DecisionResponse) => void;
  onOpenBoard: () => void;
};

export function DecisionByHandTools({ choices, doneIndex, onRespond, onOpenBoard }: Props) {
  const { t } = useTranslation();
  const chooseOption = (optionIndex: number) => onRespond({ kind: "chooseOption", optionIndex });
  const done = (
    <Button full size="lg" variant="primary" onClick={() => chooseOption(doneIndex)}>
      {t("common.done")}
    </Button>
  );
  return (
    <>
      <div className="decision-by-hand-tools" role="group" aria-label={t("overlay.byHand.tools")}>
        {choices.map((label, index) =>
          index === doneIndex ? null : (
            <Button key={label} variant="secondary" onClick={() => chooseOption(index)}>
              {getByHandToolLabel({ label, t })}
            </Button>
          ),
        )}
      </div>
      <DecisionActionBar
        onOpenBoard={onOpenBoard}
        primary={done}
        desktop={
          <div className="decision-overlay__footer decision-overlay__choices">
            {done}
            <DecisionViewBoardButton onOpenBoard={onOpenBoard} />
          </div>
        }
      />
    </>
  );
}
