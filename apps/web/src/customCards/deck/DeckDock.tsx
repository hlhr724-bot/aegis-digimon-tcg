import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import { DeckCounts } from "@/customCards/deck/DeckCounts";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { deck: ResolvedCustomDeck; customBuild: CustomBuildReference; onOpen: () => void };

export function DeckDock({ deck, customBuild, onOpen }: Props) {
  const { t } = useTranslation();
  return (
    <section className="cc-deck-dock" aria-label={t("customDeck.dock.label")}>
      <div>
        <DeckCounts deck={deck} />
        <DeckReadiness deck={deck} customBuild={customBuild} compact />
      </div>
      <Button onClick={onOpen}>{t("customDeck.dock.open")}</Button>
    </section>
  );
}
