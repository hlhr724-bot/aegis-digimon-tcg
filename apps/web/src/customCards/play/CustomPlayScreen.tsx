import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import type { Screen } from "@/design/primitives";
import { PlayHeader } from "@/play/PlayHeader";
import { PlayTab } from "@/play/PlayTab";

type Props = CustomCardsScreenProps & {
  target: CustomPlayTarget;
  rankedEnabled: boolean;
  onNav: (screen: Screen) => void;
  onStartMatch: (request: CustomMatchRequest) => void;
};

export function CustomPlayScreen({ rankedEnabled, onNav }: Props) {
  return (
    <main className="aegis-page play-page">
      <div className="aegis-page__wrap">
        <PlayHeader activeTab={PlayTab.CUSTOM.value} rankedEnabled={rankedEnabled} onNav={onNav} />
        <div className="aegis-page__body" />
      </div>
    </main>
  );
}
