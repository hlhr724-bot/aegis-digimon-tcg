import { ManualStatus } from "@aegis/shared/manual/ManualStatus";
import "@/game/manual/manualFeatures.css";
import { PermanentDpDeltaHint } from "@/game/piece/PermanentDpDeltaHint";
import { CardAceBadge } from "@/design/CardAceBadge";
import { CardZoomPreview } from "@/design/CardZoomPreview";
import { useBoardHoverZoom } from "@/game/piece/useBoardHoverZoom";
import { memo, useRef, useState, type CSSProperties } from "react";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { useCardTranslations } from "@/i18n/useCardTranslations";
import { formatFieldReference } from "@/design/fieldReference/formatFieldReference";
import { useBoardFieldReferenceVisible } from "@/design/fieldReference/useBoardFieldReferenceVisible";
import { getTranslatedCardName } from "@/i18n/getTranslatedCardName";
import { CardKind, getCardDefinition, type Permanent } from "@aegis/shared";
import { CardMini } from "../../design/cards";
import { Icons } from "../../design/icons";
import { useTranslation } from "../../i18n";
import { linkCardOverhang, sourceFanStepLimit } from "../boardModel";
import { CardBurst } from "../CardBurst";
import { useFieldShatterOrigin } from "../fieldShatter";
import { useCardLanding, CARD_LANDING_DEPTH } from "../cardLanding";
import { forcedAttackGrants, hasBlocker, restrictionBadges, sourceCountBadge } from "../fieldBadges";
import type { PendingFateBadge } from "../pendingFate";
import type { DpPulse } from "../dpPulse";
import type { FreezePulse } from "../freezePulse";
import type { PermanentBurst } from "../showcases";
import { ClawSlash } from "./ClawSlash";
import { DpPulseParticles } from "./DpPulseParticles";
import { permanentAriaLabel } from "./permanentAccessibility";
import { permanentClassName } from "./permanentClassName";
import { resolvePermanentKeywordEntries } from "./permanentKeywords";
import { PermanentBlockerBadge } from "./PermanentBlockerBadge";
import { PermanentCardStack } from "./PermanentCardStack";
import { COPY_EDGE_STEP, copyEdgeCount, PermanentCopiesBadge, PermanentCopyEdges } from "./PermanentCopies";
import { PermanentFateBadge } from "./PermanentFateBadge";
import { PermanentKeywordBadges } from "./PermanentKeywordBadges";
import { PermanentLinkedCards } from "./PermanentLinkedCards";
import { PermanentRestrictionBadges } from "./PermanentRestrictionBadges";
import { PermanentSourceBadge } from "./PermanentSourceBadge";
import { PermanentSparkles } from "./PermanentSparkles";
import { PermanentSummoningRing } from "./PermanentSummoningRing";
import { originalDP, permanentTransformation } from "../transformation";
import type { DropAttrs } from "./types";
import { usePermanentInspection } from "./usePermanentInspection";
import { getTurnedCardInlineMargin } from "@/game/getTurnedCardInlineMargin";
import { readFieldEffects } from "@/game/readFieldEffects";
import { BadgeHint } from "./BadgeHint";
import "./fieldBadges.css";

function PermanentViewBody({
  perm,
  copies = 1,
  fieldReferenceIds,
  entranceKey,
  quietEntrance = false,
  heldDeletion = false,
  keywordLabels,
  highlight,
  selectionOrder,
  candidate,
  picked = false,
  dimmed,
  compact,
  burst,
  pending,
  fate,
  shake,
  claw,
  dpPulse,
  dpBadgeSuppressed = false,
  freezePulse,
  effectSource,
  effectLinked,
  suspendDelayMs,
  heldSuspended = false,
  width,
  refCb,
  onClick,
  drop,
  onPointerDown,
  reorderEdge,
  onKeyboardActivate,
  onInspect,
  showInspect = false,
  reserveRowInlineSpace = true,
  useSelectedSleeve = true,
  turnCount,
}: {
  perm: Permanent;
  turnCount?: number;
  /** Identical permanents drawn as this one card, itself included. */
  copies?: number;
  fieldReferenceIds?: readonly string[];
  /**
   * What restarts the entrance, in place of the permanent id. A group passes its own
   * key, so a copy leaving it does not replay the entrance on the copies that stay.
   */
  entranceKey?: string;
  /** The card was already on the field (it split off a group), so it skips the entrance. */
  quietEntrance?: boolean;
  /** Preserve a deletion target's printed pose through selection, focus and break. */
  heldDeletion?: boolean;
  keywordLabels?: Readonly<Record<string, string>>;
  highlight?: boolean;
  selectionOrder?: number;
  candidate?: boolean;
  picked?: boolean;
  dimmed?: boolean;
  compact?: boolean;
  /** What an effect currently resolving is about to do to this permanent (server-projected). */
  fate?: PendingFateBadge;
  /** Shake the card: a refused action, or a battle it just lost. */
  shake?: boolean;
  /** Sweep the claw across the card, on the losing side of a battle. */
  claw?: boolean;
  /** The DP change this permanent is currently pulsing over. */
  dpPulse?: DpPulse;
  dpBadgeSuppressed?: boolean;
  /** The attack/block lock that just landed on this permanent, which jolts the card. */
  freezePulse?: FreezePulse;
  /** This permanent's own effect is activating: it glows and throws a small particle. */
  effectSource?: boolean;
  /**
   * The clause this permanent raised is on screen. The activation punch is over; what is
   * left is a steady light saying "this card is the one that toast is about", so the two
   * are read as one moment rather than as a flash and, later, a sentence somewhere else.
   */
  effectLinked?: boolean;
  /** The colour-keyed burst this permanent is playing, behind the card. */
  burst?: PermanentBurst;
  /** Held back while the card is still being announced centre-screen. */
  pending?: boolean;
  /** Staggers the suspend rotation so an unsuspend phase sweeps across the board. */
  suspendDelayMs?: number;
  /** Visual pre-unsuspend hold; legality still comes from the live permanent. */
  heldSuspended?: boolean;
  /** Explicit card width; overrides the `compact` default. */
  width?: number;
  refCb?: (el: HTMLDivElement | null) => void;
  onClick?: () => void;
  drop?: DropAttrs;
  onPointerDown?: (e: React.PointerEvent) => void;
  reorderEdge?: "before" | "after";
  /** Keyboard fallback for drag-only interactions (select to play or attack). */
  onKeyboardActivate?: () => void;
  /** Read the permanent without declaring an action or changing a pending choice. */
  onInspect?: () => void;
  /** Show the magnifier while the board is being used to choose a card or effect. */
  showInspect?: boolean;
  reserveRowInlineSpace?: boolean;
  useSelectedSleeve?: boolean;
  permSignature?: string;
}) {
  const stationaryDeparture =
    heldDeletion || fate?.fate === "delete" || fate?.fate === "trash" || fate?.fate === "effectTarget";
  const permanentWidth = width ?? (compact ? 76 : 116);
  const isVisuallySuspended = heldSuspended || perm.isSuspended;
  const turnedCardInlineMargin = getTurnedCardInlineMargin(permanentWidth);
  const trailingOverhang =
    linkCardOverhang(perm.linked.length, permanentWidth) + copyEdgeCount(copies) * COPY_EDGE_STEP;
  const reservedTurnMargin = isVisuallySuspended
    ? `${turnedCardInlineMargin}px`
    : `calc((1 - var(--field-prefer-stacked, 0)) * ${turnedCardInlineMargin}px)`;
  const leadingMargin = perm.stack.length
    ? `max(${reservedTurnMargin}, calc(4px + ${perm.stack.length - 1} * min(var(--arena-source-step, 4px), ${sourceFanStepLimit(permanentWidth, perm.stack.length)}px)))`
    : reservedTurnMargin;
  const trailingMargin =
    trailingOverhang > 0 ? `calc(${reservedTurnMargin} + ${trailingOverhang}px)` : reservedTurnMargin;
  const { t } = useTranslation();
  const translations = useCardTranslations();
  useCustomBuildVersion();
  const beginInspection = usePermanentInspection(onInspect);
  const fieldReferenceVisible = useBoardFieldReferenceVisible();
  const movedEntrance = useRef<string | undefined>(undefined);
  const fieldIdentity = entranceKey ?? perm.permanentId;
  const fieldReferences = (fieldReferenceIds ?? [perm.permanentId]).map(formatFieldReference);
  const fieldReference = fieldReferences.join(", ");
  const shortFieldReference =
    fieldReferences.length > 1 ? `${fieldReferences[0]} +${fieldReferences.length - 1}` : fieldReferences[0];
  const landingBurst = burst?.moveFromBreeding ? undefined : burst;
  if (burst?.moveFromBreeding) movedEntrance.current = fieldIdentity;
  else if (landingBurst) movedEntrance.current = undefined;
  const quietMove = movedEntrance.current === fieldIdentity;
  const entranceBurst = useRef<number | undefined>(undefined);
  if (landingBurst) entranceBurst.current = landingBurst.key;
  const topId = perm.topCard?.cardId;
  const faceDown = perm.topCard?.faceUp === false;
  const faceRef = useFieldShatterOrigin(perm.permanentId, perm.topCard?.instanceId ?? perm.permanentId, refCb);
  const arrivalKey = `${fieldIdentity}:${entranceBurst.current ?? "first"}:${pending ? "held" : "shown"}`;
  // A departure hold can release before the presented board removes its face.
  // Keep that arrival quiet; a genuine later arrival gets its own entrance again.
  const quietedEntrance = useRef({ key: arrivalKey, quiet: quietEntrance });
  if (quietedEntrance.current.key !== arrivalKey) quietedEntrance.current = { key: arrivalKey, quiet: quietEntrance };
  else if (quietEntrance) quietedEntrance.current.quiet = true;
  const landingRef = useCardLanding(arrivalKey);
  const [hovered, setHovered] = useState(false);
  const zoomPoint = useBoardHoverZoom(hovered && topId && !faceDown && !pending ? perm.permanentId : null);
  if (!perm.topCard || (!topId && !faceDown)) return null;
  const def = topId ? getCardDefinition(topId) : undefined;
  const delta = perm.retainedDpDelta || perm.currentDP - originalDP(perm);
  const hasDpDelta = delta !== 0;
  const breedingHeldDp = perm.inBreeding ? heldDpTotal(perm.heldDpEffectsJson) : 0;
  const activeKeywords = resolvePermanentKeywordEntries({ perm, keywordLabels });
  // Server truth (`Permanent.keywords`): the resolved keyword list already folds a
  // ＜Blocker＞ this Digimon only has because something granted it, so the shield is
  // never read off the printed art.
  const blocker = hasBlocker(perm);
  const sources = sourceCountBadge(perm);
  // Server truth as well (`Permanent.cannotAttack` and friends): the standing debuffs
  // an effect has imposed, worn for as long as they hold rather than only jolting the
  // card once when they land.
  const restrictions = restrictionBadges(perm);
  // Server truth as well (`Permanent.originalNameOverride` / `originalColorsOverride`): what
  // this position currently COUNTS AS after an effect rewrote its original card information.
  const transformation = permanentTransformation(perm);

  const cardName = faceDown
    ? t("game.faceDownSource")
    : getTranslatedCardName({ name: transformation?.name || def?.nameEn || topId || "", translations });
  const statuses = Object.values(ManualStatus).filter((entry) => perm.manualStatuses?.includes(entry.value));
  const statusLabels = statuses.map((entry) => t(`manual.features.status.${entry.value}`));
  const annotations = [...statusLabels, perm.manualMarker ?? ""].filter(Boolean).map((label) => ({
    label,
    description: t("manual.features.statusHint"),
  }));
  const newOption = Boolean(def?.kinds.includes(CardKind.Option)) && perm.enterFieldTurnCount === turnCount;
  const activate = onKeyboardActivate ?? onClick;
  const interactive = !!activate || !!onPointerDown;
  return (
    <div
      ref={faceRef}
      onClick={(event) => {
        if (event.detail === 0 && activate) {
          activate();
        } else {
          onClick?.();
        }
      }}
      onPointerDown={onPointerDown}
      onPointerDownCapture={beginInspection}
      onPointerEnter={(event) => setHovered(event.pointerType === "mouse")}
      onPointerLeave={() => setHovered(false)}
      onContextMenu={
        onInspect
          ? (event) => {
              event.preventDefault();
              event.stopPropagation();
              onInspect();
            }
          : undefined
      }
      onKeyDown={
        activate
          ? (event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              activate();
            }
          : undefined
      }
      // Non-interactive permanents stay unlabeled: the card art inside already
      // exposes the card name, and a second name on the wrapper reads twice.
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-pressed={interactive && candidate ? picked : undefined}
      aria-label={
        interactive
          ? permanentAriaLabel({
              perm,
              heldSuspended,
              restrictions,
              fate,
              cardName: [
                cardName,
                !faceDown && topId ? `(${topId})` : undefined,
                t("game.fieldReference", { reference: fieldReference }),
                ...statusLabels,
                perm.manualMarker,
              ]
                .filter(Boolean)
                .join(", "),
              copies,
              delta,
              hasDpDelta,
              t,
            })
          : undefined
      }
      className={permanentClassName({
        shake,
        freezePulse,
        effectSource,
        effectLinked,
        candidate,
        picked,
        threatened: fate?.fate === "effectTarget",
      })}
      {...(drop ?? {})}
      data-stationary-departure={stationaryDeparture || undefined}
      data-suspended={isVisuallySuspended || undefined}
      data-tap-target={candidate || highlight || (!!onPointerDown && !onClick) || undefined}
      data-combat-impact={(shake && claw) || undefined}
      data-permanent-id={perm.permanentId}
      data-new-option={newOption || undefined}
      data-inspectable={!!onInspect || undefined}
      data-arena-suggested={(candidate && interactive) || undefined}
      data-inspect-shown={(!!onInspect && showInspect) || undefined}
      style={{
        // The badges size themselves from the card, so a phone's smaller card gets smaller badges.
        ...({ "--permanent-width": `${permanentWidth}px` } as CSSProperties),
        position: "relative",
        cursor: interactive ? "pointer" : "default",
        touchAction: "pan-x",
        opacity: dimmed ? 0.4 : 1,
        // The reference client hides the destination until the centre-screen
        // announcement is over, rather than flying the card across the board.
        visibility: pending ? "hidden" : undefined,
        transform: !stationaryDeparture && (highlight || effectSource || effectLinked) ? "translateY(-6px)" : "none",
        marginInlineStart: reserveRowInlineSpace ? leadingMargin : undefined,
        marginInlineEnd: reserveRowInlineSpace ? trailingMargin : undefined,
        transition: stationaryDeparture
          ? "opacity 160ms"
          : "transform 160ms, opacity 160ms, margin-inline-start 200ms, margin-inline-end 200ms",
      }}
    >
      {def || !fieldReferenceVisible ? null : (
        <span
          className="game-permanent__field-reference"
          title={t("game.fieldReference", { reference: fieldReference })}
          aria-label={t("game.fieldReference", {
            reference: fieldReference,
          })}
        >
          {shortFieldReference}
        </span>
      )}
      {copies > 1 ? (
        <PermanentCopyEdges
          cardId={faceDown ? "" : (topId ?? "")}
          copies={copies}
          width={permanentWidth}
          suspended={isVisuallySuspended}
        />
      ) : null}
      {selectionOrder !== undefined ? (
        <span
          className="game-permanent__material-order"
          aria-label={t("overlay.dnaMaterialOrder", { number: selectionOrder })}
        >
          {selectionOrder}
        </span>
      ) : picked && candidate ? (
        <span className="game-permanent__picked-mark" aria-hidden="true">
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
          </svg>
        </span>
      ) : null}
      <PermanentCardStack stack={perm.stack} width={permanentWidth} />
      <PermanentLinkedCards linked={perm.linked} width={permanentWidth} useSelectedSleeve={useSelectedSleeve} />
      {/* Re-keying on an accepted arrival remounts the wrapper, which is what
          restarts the CSS entrance: the card sparkles when it reaches the board
          and again on every digivolution. `pending` is part of the signature
          because the permanent mounts while it is still hidden behind the
          centre-screen showcase — without it the entrance ran out its whole
          duration under `visibility: hidden` and the card simply appeared. */}
      <div
        key={arrivalKey}
        ref={landingRef}
        className={`game-card-enter${quietedEntrance.current.quiet || quietMove || (!landingBurst && entranceBurst.current !== undefined) ? " game-card-enter--quiet" : ""}${landingBurst ? " game-card-landing" : ""}${landingBurst?.grandLanding ? " game-card-landing--grand" : ""}`}
        data-testid={landingBurst?.variant === "play" ? "confirmed-play-landing" : undefined}
        data-card-id={landingBurst?.variant === "play" ? topId : undefined}
        data-permanent-id={landingBurst?.variant === "play" ? perm.permanentId : undefined}
        style={
          {
            position: "relative",
            zIndex: 1,
            "--card-landing-start-depth": CARD_LANDING_DEPTH,
          } as CSSProperties
        }
      >
        {landingBurst ? (
          <CardBurst
            key={landingBurst.key}
            cueKey={landingBurst.key}
            variant={landingBurst.variant}
            color={landingBurst.color}
            landing={landingBurst.variant === "play" || landingBurst.variant === "evolve"}
          />
        ) : null}
        <CardMini
          cardId={topId}
          faceDown={faceDown}
          useSelectedSleeve={useSelectedSleeve}
          artId={perm.topCard?.artId}
          width={permanentWidth}
          suspended={isVisuallySuspended}
          suspendDelayMs={suspendDelayMs}
          selected={highlight}
          attackable={candidate}
          dp={perm.retainedDpDelta ? 0 : perm.currentDP}
          dpDelta={hasDpDelta && !dpBadgeSuppressed ? delta : undefined}
          renderDpDelta={(node) => (
            <PermanentDpDeltaHint delta={delta} baseDp={perm.retainedDpDelta ? undefined : originalDP(perm)}>
              {node}
            </PermanentDpDeltaHint>
          )}
          identity={transformation}
          reference={fieldReferenceVisible ? shortFieldReference : undefined}
          info
          zoomOnHover={false}
        />
        <PermanentSparkles />
        {perm.summoningSick ? <PermanentSummoningRing /> : null}
        {/* The claw the reference client sweeps over a permanent that lost its
            battle, a beat before the shatter. Purely decorative, so it sits above
            the art and takes no pointer events. */}
        {claw ? <ClawSlash key={`claw-${perm.permanentId}`} fixedFieldAnchor /> : null}
        {dpPulse ? <DpPulseParticles key={dpPulse.key} pulse={dpPulse} /> : null}
      </div>
      {topId && zoomPoint ? (
        <CardZoomPreview cardId={topId} artId={perm.topCard.artId} x={zoomPoint.x} y={zoomPoint.y} fallbackIndex={0} />
      ) : null}
      {newOption ? (
        <span className="game-permanent__new-option" title={t("field.newOptionHint")}>
          {t("field.newOption")}
        </span>
      ) : null}
      {breedingHeldDp ? (
        <BadgeHint
          className="game-permanent__held-dp"
          data-held-dp={breedingHeldDp}
          data-tone={breedingHeldDp < 0 ? "down" : "up"}
          hint={{ title: t("field.breedingHeldDpTitle"), description: t("field.breedingHeldDpHint") }}
        >
          <Icons.Clock size={10} />
          {`${breedingHeldDp > 0 ? "+" : "−"}${Math.abs(breedingHeldDp).toLocaleString()} DP`}
        </BadgeHint>
      ) : null}
      <CardAceBadge cardId={topId} />
      {sources ? <PermanentSourceBadge sources={sources} /> : null}
      {copies > 1 ? <PermanentCopiesBadge copies={copies} /> : null}
      {blocker ? <PermanentBlockerBadge /> : null}
      {fate ? <PermanentFateBadge fate={fate} /> : null}
      {activeKeywords.length > 0 || annotations.length > 0 ? (
        <PermanentKeywordBadges
          keywords={activeKeywords}
          annotations={annotations}
          securityAttackModifier={perm.securityAttackModifier}
          cardWidth={permanentWidth}
        />
      ) : null}
      {restrictions.length > 0 || perm.grantedEffectTexts.length > 0 ? (
        <PermanentRestrictionBadges
          restrictions={restrictions}
          forcedAttackGrants={forcedAttackGrants(perm)}
          grantedEffectTexts={[...perm.grantedEffectTexts]}
        />
      ) : null}
      {reorderEdge ? <span aria-hidden="true" className="game-hand-reorder-marker" data-edge={reorderEdge} /> : null}
      {onInspect && showInspect ? (
        <button
          type="button"
          className="game-permanent__inspect"
          data-arena-inspect
          aria-label={t("game.inspectCard", { card: cardName })}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onInspect();
          }}
        >
          <Icons.Search size={14} />
        </button>
      ) : null}
    </div>
  );
}

type PermanentViewProps = Parameters<typeof PermanentViewBody>[0];

function sameEntries(previous: unknown, next: unknown): boolean {
  if (previous === next) return true;
  if (!previous || !next || typeof previous !== "object" || typeof next !== "object") return false;
  if (
    Array.isArray(previous) !== Array.isArray(next) ||
    Object.getPrototypeOf(previous) !== Object.getPrototypeOf(next)
  )
    return false;
  const previousKeys = Object.keys(previous);
  return (
    previousKeys.length === Object.keys(next).length &&
    previousKeys.every((key) => Reflect.get(previous, key) === Reflect.get(next, key))
  );
}

function heldDpTotal(json: string): number {
  return readFieldEffects(json).reduce(
    (total, effect) => (effect.kind === "dp" ? total + Number(effect.value) : total),
    0,
  );
}

function samePermanentViewProps(previous: PermanentViewProps, next: PermanentViewProps): boolean {
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)] as (keyof PermanentViewProps)[]);
  for (const key of keys) {
    const before = previous[key];
    const after = next[key];
    if (before === after) continue;
    if (key === "perm") continue;
    if (key === "refCb") {
      if (!before || !after || !sameEntries(previous.fieldReferenceIds, next.fieldReferenceIds)) return false;
      continue;
    }
    if (!sameEntries(before, after)) return false;
  }
  return true;
}

const MemoizedPermanentView = memo(PermanentViewBody, samePermanentViewProps);

export function PermanentView(props: PermanentViewProps) {
  const latest = useRef(props);
  latest.current = props;
  const [handlers] = useState(() => ({
    onClick: () => latest.current.onClick?.(),
    onPointerDown: (event: React.PointerEvent) => latest.current.onPointerDown?.(event),
    onKeyboardActivate: () => latest.current.onKeyboardActivate?.(),
    onInspect: () => latest.current.onInspect?.(),
  }));
  return (
    <MemoizedPermanentView
      {...props}
      permSignature={JSON.stringify(props.perm)}
      onClick={props.onClick && handlers.onClick}
      onPointerDown={props.onPointerDown && handlers.onPointerDown}
      onKeyboardActivate={props.onKeyboardActivate && handlers.onKeyboardActivate}
      onInspect={props.onInspect && handlers.onInspect}
    />
  );
}
