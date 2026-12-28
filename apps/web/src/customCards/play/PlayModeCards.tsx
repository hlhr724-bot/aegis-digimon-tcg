import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getDeckModeProblem } from "@/customCards/play/getDeckModeProblem";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/screens/lobby.css";

type Props = {
  deck: ResolvedCustomDeck;
  payload: CustomBuildPayload;
  mode: CustomPlayMode;
  onChange: (mode: CustomPlayMode) => void;
};

export function PlayModeCards({ deck, payload, mode, onChange }: Props) {
  const { t } = useTranslation();
  const isRoomMode = (value: CustomPlayMode) =>
    value === CustomPlayMode.PRIVATE_AUTOMATIC.value || value === CustomPlayMode.PRIVATE_MANUAL.value;
  const roomMode = getDeckPlayModes({ deck, payload }).find(isRoomMode) ?? CustomPlayMode.PRIVATE_MANUAL.value;
  const cards = [
    {
      mode: CustomPlayMode.QUEUE.value,
      title: t("customCards.name.customQueue"),
      description: t("customCards.play.queueDescription"),
      icon: Icons.Users,
    },
    {
      mode: CustomPlayMode.BOT.value,
      title: t("customCards.name.bot"),
      description: t("customCards.play.botDescription"),
      icon: Icons.Bot,
    },
    {
      mode: roomMode,
      title: t("customCards.name.privateRoom"),
      description: t("customCards.play.roomDescription"),
      icon: Icons.Link2,
    },
  ];
  return (
    <div className="lobby-modes" role="group" aria-label={t("customCards.play.chooseMode")}>
      {cards.map(({ mode: cardMode, title, description, icon: Icon }) => {
        const problem = getDeckModeProblem({ deck, payload, mode: cardMode, t });
        const isSelected = isRoomMode(cardMode) ? isRoomMode(mode) : cardMode === mode;
        return (
          <button
            type="button"
            key={title}
            className={`lobby-mode${isSelected ? " is-selected" : ""}`}
            aria-pressed={isSelected}
            disabled={Boolean(problem)}
            onClick={() => {
              if (!isSelected) {
                onChange(cardMode);
              }
            }}
          >
            <span className="lobby-mode__icon">
              <Icon size={20} />
            </span>
            <span className="lobby-mode__text">
              <span className="lobby-mode__title">{title}</span>
              <span className="lobby-mode__description">{problem ?? description}</span>
            </span>
            {isSelected ? <Icons.CircleCheck className="lobby-mode__selected-mark" size={20} /> : null}
          </button>
        );
      })}
    </div>
  );
}
