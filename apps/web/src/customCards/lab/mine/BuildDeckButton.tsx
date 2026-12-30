import { useState } from "react";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type DeckSet = Pick<CustomSetSummary, "setId" | "name" | "colors" | "iconImageHash" | "authorName" | "setCode">;
type Props = Pick<CustomCardsScreenProps, "navigate"> & { sets: readonly DeckSet[] };

export function BuildDeckButton({ sets, navigate }: Props) {
  const { t } = useTranslation();
  const [isChoosing, setIsChoosing] = useState(false);
  const label = t("customCards.action.buildDeck");
  const [first] = sets;
  if (!first) {
    return null;
  }
  function startDeck() {
    if (sets.length === 1 && first) {
      navigate(customCardsRoutes.newDeck({ setId: first.setId }));
      return;
    }
    setIsChoosing(true);
  }
  return (
    <>
      <Button
        variant="secondary"
        icon={Icons.Plus}
        size="sm"
        aria-haspopup={sets.length > 1 ? "dialog" : undefined}
        onClick={startDeck}
      >
        {label}
      </Button>
      {isChoosing ? (
        <SheetDialog title={label} onClose={() => setIsChoosing(false)}>
          <ul className="cc-lab-rows cc-lab-choices">
            {sets.map(({ setId, name, colors, iconImageHash, authorName, setCode }) => (
              <li key={setId}>
                <LabLink route={customCardsRoutes.newDeck({ setId })} navigate={navigate}>
                  <SetIdentityRow
                    name={name}
                    colors={colors}
                    iconImageHash={iconImageHash}
                    authorName={authorName}
                    trailing={<code>{setCode}</code>}
                  />
                  <Icons.ChevronRight size={18} />
                </LabLink>
              </li>
            ))}
          </ul>
        </SheetDialog>
      ) : null}
    </>
  );
}
