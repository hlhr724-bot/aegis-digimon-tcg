import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { CustomPlayHub } from "@/customCards/play/CustomPlayHub";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { JoinCustomRoom } from "@/customCards/play/JoinCustomRoom";
import type { Screen } from "@/design/primitives";
import { PlayHeader } from "@/play/PlayHeader";
import { PlayTab } from "@/play/PlayTab";

type Props = CustomCardsScreenProps & {
  target: CustomPlayTarget;
  rankedEnabled: boolean;
  onNav: (screen: Screen) => void;
  onStartMatch: (request: CustomMatchRequest) => void;
};

export function CustomPlayScreen({ target, rankedEnabled, onNav, ...screenProps }: Props) {
  return (
    <main className="aegis-page play-page">
      <div className="aegis-page__wrap">
        <PlayHeader activeTab={PlayTab.CUSTOM.value} rankedEnabled={rankedEnabled} onNav={onNav} />
        <div className="aegis-page__body">
          {target.roomCode && target.hostsRoom !== true ? (
            <JoinCustomRoom target={target} code={target.roomCode} {...screenProps} />
          ) : (
            <CustomPlayHub
              key={`${target.setId}:${target.build}:${target.deckId}:${target.mode}`}
              target={target}
              {...screenProps}
            />
          )}
        </div>
      </div>
    </main>
  );
}
