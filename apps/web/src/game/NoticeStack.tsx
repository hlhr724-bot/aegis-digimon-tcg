import { useWatchedPlayers } from "@/game/watchedPlayers/useWatchedPlayers";
import { getCardTextField } from "@/i18n/getCardTextField";
import { EffectText } from "./EffectText";
/* The framed notice of the reference client: a dark plate
   carrying the clause that just resolved next to the art of the card that
   resolved it.

   One notice, not a stack: the presentation queue decides which moment a slot is
   showing (narration.ts), and this file draws it. The name is kept because the
   frame — the draining bar, the close button — is the same thing it always was.

   The clause is always printed, on every layout. It is the one thing on the notice
   the player cannot get from the board itself, and the phone's single slot now
   shows one moment at a time, so there is room for it. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CardMini } from "../design/cards";
import { DESKTOP_NOTICE_QUERY, useMediaQuery } from "../design/useMediaQuery";
import { Icons } from "../design/icons";
import { useTranslation } from "../i18n";
import { CardLink, CardLinkedText, cardDisplayName, useCardOpener } from "./cardLinks";
import { ReadingBar } from "@/game/ReadingBar";
import { Side } from "@/game/side";
import { MATCH_TIMER_TIMEOUT_LIMIT } from "@aegis/shared/matchTimer";
import { TIMING_LABELS, noticeEffectClause } from "./overlay";
import { type MatchNotice, type NoticeKeyword, type StackStripReason } from "./notices";
import { useNoticeSize } from "@/game/noticeSize/useNoticeSize";

/** The art beside the clause: a thumbnail on a phone, a readable card on a desktop board. */
const NOTICE_THUMB_WIDTH = 32;
const NOTICE_THUMB_WIDTH_DESKTOP = 64;

const PREVENTION_KEYWORD_DESCRIPTION_KEYS = {
  scapegoat: "notice.keywordDescription.scapegoat",
  decoy: "notice.keywordDescription.decoy",
  guard: "notice.keywordDescription.guard",
  fragment: "notice.keywordDescription.fragment",
  armorPurge: "notice.keywordDescription.armorPurge",
} as const;

interface ThumbWidthParams {
  material: boolean;
  desktop: boolean;
}

function getThumbWidth({ material, desktop }: ThumbWidthParams): number {
  if (material) {
    return desktop ? 42 : 26;
  }
  return desktop ? NOTICE_THUMB_WIDTH_DESKTOP : NOTICE_THUMB_WIDTH;
}

/**
 * The notice's art, opening the card when the board has somewhere to open it.
 *
 * Decorative: the notice already names the card next to it as a link, and a
 * second accessible copy would make every card on screen ambiguous.
 */
function NoticeThumb({ cardId, artId, material = false }: { cardId: string; artId?: string; material?: boolean }) {
  const openCard = useCardOpener();
  const desktop = useMediaQuery(DESKTOP_NOTICE_QUERY);
  const { scale } = useNoticeSize();
  const width = Math.round(getThumbWidth({ material, desktop }) * scale);
  return (
    <span className={`match-notice__thumb${material ? " match-notice__thumb--material" : ""}`} aria-hidden="true">
      <CardMini
        cardId={cardId}
        artId={artId}
        width={width}
        zoomOnHover={false}
        onClick={openCard ? () => openCard(cardId, artId) : undefined}
      />
    </span>
  );
}

type FoldedClauseProps = { children: ReactNode; onExpandHold: (held: boolean) => void };

function FoldedClause({ children, onExpandHold }: FoldedClauseProps) {
  const { t } = useTranslation();
  const clause = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const holdRef = useRef(onExpandHold);
  holdRef.current = onExpandHold;
  useEffect(() => {
    if (!expanded) {
      return;
    }
    holdRef.current(true);
    return () => holdRef.current(false);
  }, [expanded]);
  function toggle() {
    const text = clause.current?.querySelector(".match-notice__text");
    const isCut = Boolean(text && text.scrollHeight > text.clientHeight + 1);
    setExpanded((current) => !current && isCut);
  }
  return (
    <div className="match-notice__clause" data-expanded={expanded || undefined} ref={clause}>
      {children}
      <button
        className="match-notice__expand"
        type="button"
        aria-expanded={expanded}
        aria-label={t(expanded ? "notice.collapse" : "notice.expand")}
        onClick={toggle}
      />
    </div>
  );
}

function EffectNoticeBody({
  ownerName,
  cardId,
  timing,
  description,
  effectTextPart,
  manualSignalText,
  isInherited,
  activatedBy,
  count,
  onExpandHold,
}: {
  ownerName?: string;
  cardId: string;
  timing?: string;
  description?: string;
  effectTextPart?: string;
  manualSignalText?: string;
  isInherited?: boolean;
  activatedBy?: { cardId: string; timing?: string };
  count?: number;
  onExpandHold?: (held: boolean) => void;
}) {
  const { t } = useTranslation();
  const clause = manualSignalText ?? noticeEffectClause({ cardId, timing, description, effectTextPart, isInherited });
  let label = (timing ? TIMING_LABELS[timing] : undefined) ?? t("overlay.effect");
  if (manualSignalText) {
    label = t("manual.signal.title");
  }
  /* The clause prints its own timing in brackets, so with a clause on screen the label only
     repeats it. It stays in the DOM for a screen reader. */
  const text = clause ? (
    <p className="match-notice__text">
      <EffectText
        text={clause}
        cardId={cardId}
        field={getCardTextField({ cardId, timing, isInherited, text: clause })}
        surface="notice"
        timing={timing}
        allowContext
      />
    </p>
  ) : null;
  const restated = Boolean(clause) && !manualSignalText;
  return (
    <div className="match-notice__copy">
      {ownerName ? <span className="match-notice__owner">{ownerName}</span> : null}
      <span className="match-notice__label" data-quiet={restated || undefined}>
        {label}
      </span>
      <strong className="match-notice__title">
        <CardLink cardId={cardId} />
      </strong>
      {count !== undefined && count > 1 ? <span className="match-notice__count">×{count}</span> : null}
      {/* The clause is the card's printed text: it names other cards, but only as
          prose this client cannot resolve to ids, so it stays unlinked. */}
      {text && onExpandHold ? <FoldedClause onExpandHold={onExpandHold}>{text}</FoldedClause> : text}
      {activatedBy ? <ActivatedByLine activatedBy={activatedBy} /> : null}
    </div>
  );
}

function ActivatedByLine({ activatedBy }: { activatedBy: { cardId: string; timing?: string } }) {
  const { t } = useTranslation();
  const card = cardDisplayName(activatedBy.cardId, t);
  const timingLabel = activatedBy.timing ? TIMING_LABELS[activatedBy.timing] : undefined;
  const text = timingLabel
    ? t("notice.effectActivatedByTiming", { card, timing: `[${timingLabel}]` })
    : t("notice.effectActivatedBy", { card });
  return (
    <span className="match-notice__via">
      <CardLinkedText text={text} cardIds={[activatedBy.cardId]} />
    </span>
  );
}

type SecurityGainNoticeBodyParams = { amount: number; side: Side; recovery: boolean };

/** The security-increase call-out, shared by ＜Recovery＞ and any other effect stacking a card there. */
function SecurityGainNoticeBody({ amount, side, recovery }: SecurityGainNoticeBodyParams) {
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  const label = watchedPlayers
    ? t("game.oppSecurityPile", { name: watchedPlayers[side] })
    : t(side === Side.Viewer ? "overlay.recoveryYou" : "overlay.recoveryOpp");
  return (
    <>
      <span className="match-notice__icon">
        <Icons.ShieldCheck size={22} />
      </span>
      <div className="match-notice__copy">
        <span className="match-notice__label">{label}</span>
        <strong className="match-notice__title">
          {t(recovery ? "overlay.recovery" : "overlay.securityGain", { count: amount })}
        </strong>
      </div>
    </>
  );
}

/** The named-mechanic call-out: an accent-blue pill saying what just happened, over the card that did it. */
function KeywordNoticeBody({
  keyword,
  cardId,
  materialCardIds,
  onExpandHold,
}: {
  keyword: NoticeKeyword;
  cardId: string;
  materialCardIds?: readonly string[];
  onExpandHold?: (held: boolean) => void;
}) {
  const { t } = useTranslation();
  const descriptionKey =
    keyword in PREVENTION_KEYWORD_DESCRIPTION_KEYS
      ? PREVENTION_KEYWORD_DESCRIPTION_KEYS[keyword as keyof typeof PREVENTION_KEYWORD_DESCRIPTION_KEYS]
      : undefined;
  const text = descriptionKey ? <p className="match-notice__text">{t(descriptionKey)}</p> : null;
  return (
    <>
      <NoticeThumb cardId={cardId} />
      <div className="match-notice__copy">
        <strong className="match-notice__keyword">{t(`notice.keyword.${keyword}` as const)}</strong>
        {text && onExpandHold ? <FoldedClause onExpandHold={onExpandHold}>{text}</FoldedClause> : text}
        {materialCardIds?.length ? (
          <div className="match-notice__materials" aria-label={t("notice.digiXrosMaterials")}>
            {materialCardIds.map((materialCardId, index) => (
              <NoticeThumb key={`${materialCardId}:${index}`} cardId={materialCardId} material />
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}

/**
 * A permanent that lost its top card but stayed on the field: the pill names the mechanic,
 * the sentence names who did it to which card, and the art is the card that left.
 */
function StackStripNoticeBody({
  reason,
  cardId,
  artId,
  sourceCardId,
  side,
}: {
  reason: StackStripReason;
  cardId: string;
  artId?: string;
  sourceCardId?: string;
  side: Side;
}) {
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  const sentence = sourceCardId
    ? t(`notice.stackStripSentence.${reason}.${watchedPlayers ? "player" : side}` as const, {
        source: cardDisplayName(sourceCardId, t),
        card: cardDisplayName(cardId, t),
        player: watchedPlayers?.[side] ?? "",
      })
    : undefined;
  return (
    <>
      <NoticeThumb cardId={cardId} artId={artId} />
      <div className="match-notice__copy">
        <strong className="match-notice__keyword">{t(`notice.stackStrip.${reason}` as const)}</strong>
        {sentence ? (
          <p className="match-notice__text">
            <CardLinkedText text={sentence} cardIds={[sourceCardId, cardId]} />
          </p>
        ) : (
          <span className="match-notice__label">
            <CardLink cardId={cardId} artId={artId} />
          </span>
        )}
      </div>
    </>
  );
}

function RejectionNoticeBody({ reason }: { reason: string }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="match-notice__icon">
        <Icons.CircleAlert size={20} />
      </span>
      <div className="match-notice__copy">
        <span className="match-notice__label">{t("notice.rejected")}</span>
        <strong className="match-notice__title">{reason}</strong>
      </div>
    </>
  );
}

type TimeWarningNoticeBodyParams = { seconds: number };

function TimeWarningNoticeBody({ seconds }: TimeWarningNoticeBodyParams) {
  const { t } = useTranslation();
  const title = seconds === 60 ? t("game.timer.minuteLeft") : t("game.timer.secondsLeft", { seconds });
  return (
    <>
      <span className="match-notice__icon">
        <Icons.Clock size={20} />
      </span>
      <div className="match-notice__copy">
        <span className="match-notice__label">{t("game.timer.low")}</span>
        <strong className="match-notice__title">{title}</strong>
      </div>
    </>
  );
}

type TimeoutNoticeBodyParams = { count: number; playerName: string; side: Side };

function TimeoutNoticeBody({ count, playerName, side }: TimeoutNoticeBodyParams) {
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  const mine = side === Side.Viewer && !watchedPlayers;
  const isLastBeforeLoss = count === MATCH_TIMER_TIMEOUT_LIMIT - 1;
  return (
    <>
      <span className="match-notice__icon">
        <Icons.Clock size={20} />
      </span>
      <div className="match-notice__copy">
        <span className="match-notice__label">
          {t("game.timer.timeoutInfo", { count, limit: MATCH_TIMER_TIMEOUT_LIMIT })}
        </span>
        <strong className="match-notice__title">
          {mine
            ? t("game.timer.timeoutNotice")
            : t("log.turnClockExpired", { player: playerName || t("game.opponent") })}
        </strong>
        {mine && isLastBeforeLoss ? <p className="match-notice__text">{t("game.timer.timeoutLast")}</p> : null}
      </div>
    </>
  );
}

export function NoticeStack({
  notice,
  ownerName,
  remainingMs,
  held = false,
  onDismiss,
  onExpandHold,
}: {
  notice: MatchNotice;
  ownerName?: string;
  /** What is left of the item's reading time, which is what the border erodes over. */
  remainingMs: number;
  /** The clock is stopped (a decision is waiting), so the eroding border pauses with it. */
  held?: boolean;
  /** The close button, which advances to the next moment. */
  onDismiss: (id: string) => void;
  onExpandHold?: (held: boolean) => void;
}) {
  const { t } = useTranslation();
  const { body } = notice;
  return (
    <div className="match-notice-stack" data-held={held || undefined} data-testid="match-notice-stack">
      <article
        className="match-notice"
        data-variant={body.variant}
        data-keyword={body.variant === "keyword" ? body.keyword : undefined}
        data-side={notice.side}
        data-testid="match-notice"
        role="status"
        aria-live="polite"
      >
        <ReadingBar className="match-notice__erode" remainingMs={remainingMs} />
        {body.variant === "effect" ? (
          <>
            <NoticeThumb cardId={body.cardId} artId={body.artId} />
            <EffectNoticeBody
              ownerName={ownerName}
              cardId={body.cardId}
              timing={body.timing}
              description={body.description}
              effectTextPart={body.effectTextPart}
              manualSignalText={body.manualSignalText}
              isInherited={body.isInherited}
              onExpandHold={onExpandHold}
              {...(body.activatedBy !== undefined ? { activatedBy: body.activatedBy } : {})}
              {...(body.count !== undefined ? { count: body.count } : {})}
            />
          </>
        ) : body.variant === "recovery" || body.variant === "securityGain" ? (
          <SecurityGainNoticeBody amount={body.amount} side={notice.side} recovery={body.variant === "recovery"} />
        ) : body.variant === "keyword" ? (
          <KeywordNoticeBody
            keyword={body.keyword}
            cardId={body.cardId}
            materialCardIds={body.materialCardIds}
            onExpandHold={onExpandHold}
          />
        ) : body.variant === "stackStrip" ? (
          <StackStripNoticeBody
            reason={body.reason}
            cardId={body.cardId}
            artId={body.artId}
            sourceCardId={body.sourceCardId}
            side={notice.side}
          />
        ) : body.variant === "rejection" ? (
          <RejectionNoticeBody reason={body.reason} />
        ) : body.variant === "timeWarning" ? (
          <TimeWarningNoticeBody seconds={body.seconds} />
        ) : body.variant === "timeout" ? (
          <TimeoutNoticeBody count={body.count} playerName={body.playerName} side={notice.side} />
        ) : /* A deletion is a titled list of cards, so the board draws it with the panel
               component the trashed-cards list already uses (`narration.ts`,
               `deletionPanel`) rather than in this frame. */
        null}
        <button
          className="match-notice__close"
          type="button"
          aria-label={t("notice.dismiss")}
          onClick={() => onDismiss(notice.id)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </article>
    </div>
  );
}
