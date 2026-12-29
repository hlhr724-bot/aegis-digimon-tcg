import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getDeckModeProblem } from "@/customCards/play/getDeckModeProblem";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";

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
  ].map((card) => ({
    ...card,
    problem: getDeckModeProblem({ deck, payload, mode: card.mode, t }),
    selected: isRoomMode(card.mode) ? isRoomMode(mode) : card.mode === mode,
  }));
  const problems = new Set(cards.flatMap(({ problem }) => (problem ? [problem] : [])));
  const active = cards.find(({ selected }) => selected);
  return (
    <div className="cc-play-modes" role="group" aria-label={t("customCards.play.chooseMode")}>
      {cards.map(({ mode: cardMode, title, description, icon: Icon, problem, selected }) => (
        <button
          type="button"
          key={cardMode}
          className="cc-play-mode"
          aria-pressed={selected}
          disabled={Boolean(problem)}
          title={problem ?? description}
          onClick={() => {
            if (!selected) {
              onChange(cardMode);
            }
          }}
        >
          <Icon size={24} />
          {title}
          {problem ? <span className="aegis-sr-only">{problem}</span> : null}
          {selected ? <Icons.CircleCheck className="cc-play-mode__mark" size={16} /> : null}
        </button>
      ))}
      {Array.from(problems, (problem) => (
        <p key={problem} className="cc-play-mode__problem">
          {problem}
        </p>
      ))}
      {active && active.mode !== CustomPlayMode.QUEUE.value && !active.problem && problems.size === 0 ? (
        <p className="cc-play-mode__description">{active.description}</p>
      ) : null}
    </div>
  );
}
