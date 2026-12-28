import type {
  ReplayPosition,
  ReplayPositionPermanent,
  ReplayPositionSeat,
} from "@aegis/shared/replays/practice/ReplayPosition";
import { displayMemory } from "@/game/boardModel";
import { LogCardThumbnail } from "@/game/log/LogCardThumbnail";
import { useTranslation } from "@/i18n";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";

const SHOWN_CARDS = 6;

function SavedReplayMomentCard({ permanent }: { permanent: ReplayPositionPermanent }) {
  return (
    <span className="saved-replay-moments__card" data-suspended={permanent.suspended}>
      <LogCardThumbnail cardId={permanent.card} />
    </span>
  );
}

function SavedReplayMomentSide({ label, seat }: { label: string; seat: ReplayPositionSeat }) {
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const { battleArea, breeding, hand, security } = seat;
  const hiddenCount = battleArea.length - SHOWN_CARDS;
  const describeCard = ({ card, suspended }: ReplayPositionPermanent) =>
    suspended ? `${getCardName(card)} (${t("overlay.suspended")})` : getCardName(card);
  const battleSummary = `${label}: ${battleArea.map(describeCard).join(", ") || t("game.noDigimon")}`;
  const summary = breeding ? `${battleSummary}. ${t("game.breedingArea")}: ${describeCard(breeding)}` : battleSummary;
  return (
    <div className="saved-replay-moments__side">
      <div className="saved-replay-moments__counts">
        <strong>{label}</strong>
        <dl>
          <div>
            <dt>{t("overlay.counterZoneHand")}</dt>
            <dd>{hand.length}</dd>
          </div>
          <div>
            <dt>{t("overlay.triggerSourceSecurity")}</dt>
            <dd>{security.length}</dd>
          </div>
        </dl>
      </div>
      <div className="saved-replay-moments__zones" role="img" aria-label={summary}>
        {breeding ? (
          <div className="saved-replay-moments__breeding">
            <span>{t("game.breedingArea")}</span>
            <SavedReplayMomentCard permanent={breeding} />
          </div>
        ) : null}
        <div className="saved-replay-moments__cards">
          {battleArea.length === 0 ? <p>{t("game.noDigimon")}</p> : null}
          {battleArea.slice(0, SHOWN_CARDS).map((permanent, index) => (
            <SavedReplayMomentCard key={index} permanent={permanent} />
          ))}
          {hiddenCount > 0 ? <span className="saved-replay-moments__more">+{hiddenCount}</span> : null}
        </div>
      </div>
    </div>
  );
}

export function SavedReplayMomentBoard({ position }: { position: ReplayPosition }) {
  const { t } = useTranslation();
  const [viewer, opponent] = position.seats;
  const memory = displayMemory(position, 0);
  return (
    <div className="saved-replay-moments__board">
      <SavedReplayMomentSide label={t("game.opponent")} seat={opponent} />
      <p className="saved-replay-moments__turn">
        <span>{t(position.turnSeat === 0 ? "game.yourTurn" : "game.opponentsTurn")}</span>
        <span>{t("game.memoryGauge", { memory: memory > 0 ? `+${memory}` : `${memory}` })}</span>
      </p>
      <SavedReplayMomentSide label={t("game.you")} seat={viewer} />
    </div>
  );
}
