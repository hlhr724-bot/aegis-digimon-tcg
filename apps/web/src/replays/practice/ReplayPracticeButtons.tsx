import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n";
import { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";

const icons = {
  [ReplayPracticeOpponent.BOT.value]: Icons.Play,
  [ReplayPracticeOpponent.BOTH_SEATS.value]: Icons.Users,
  [ReplayPracticeOpponent.FRIEND.value]: Icons.UserPlus,
};

export function ReplayPracticeButtons({
  position,
  onPlay,
}: {
  position: ReplayPosition | undefined;
  onPlay: (position: ReplayPosition, opponent: ReplayPracticeOpponent) => void;
}) {
  const { t } = useTranslation();
  return Object.values(ReplayPracticeOpponent).map((opponent) => (
    <Button
      key={opponent.value}
      size="sm"
      variant="secondary"
      icon={icons[opponent.value]}
      title={t(opponent.hintKey)}
      disabled={position === undefined}
      onClick={() => {
        if (position) onPlay(position, opponent.value);
      }}
    >
      {t(opponent.labelKey)}
    </Button>
  ));
}
