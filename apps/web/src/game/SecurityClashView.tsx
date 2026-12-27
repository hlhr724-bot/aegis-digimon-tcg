import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
/* The security check, fought on the field: the revealed card lands on its owner's half,
   which darkens around it, across from the attacking Digimon. Whoever loses takes the claw
   where it stands. Decoration only — it never takes pointer input, and the contents and the timeline come from ./securityClash. */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getCardDefinition } from "@aegis/shared";
import { CardFull } from "../design/cards";
import { colorKey, type ColorName } from "../design/theme";
import { ClawSlash } from "./piece";
import { CardBurst } from "./CardBurst";
import { CardShatter } from "./CardShatterView";
import { AttackerClaw } from "./AttackerClaw";
import { measureSecurityDuel, type SecurityDuelPlacement } from "./measureSecurityDuel";
import { TIMINGS } from "./timings";
import { useTranslation } from "../i18n";
import { useCardOpener } from "./cardLinks";
import {
  orderSecurityClashFighters,
  type SecurityBranchScene,
  type SecurityBreakScene,
  type SecurityClashFighter,
  type SecurityClashScene,
} from "./securityClash";

/* The narrow blocks in game.css override both widths, so these are the pointer sizes. */
const CLASH_CARD_WIDTH = 120;

/* A destroyed card stands alone with nothing printed around it, so it takes the room a
   check splits between two cards and their captions. */
const DESTROYED_CARD_WIDTH = 236;

const BRANCH_CARD_WIDTH = 150;

const RESOLUTION_LABEL_KEYS = {
  // The check is still resolving on the server, so the scene says what it knows: this card
  // was revealed, and what it does is happening now.
  pending: "overlay.securityResolving",
  battle: "overlay.securityBattle",
  effect: "overlay.securityEffect",
  trashed: "overlay.securityTrashed",
} as const;

/* A card an effect trashed never had a chance to do anything, so nothing a check's scene
   prints applies: it was not checked, and "no effect" would read as a verdict on a card
   that was never given one. The scene is the card alone — revealed and broken,
   the way the reference client's `DestroySecurityEffect` plays it — and the one line it
   still owes is the accessible name of what happened. */
const DESTRUCTION_ROLE_KEY = "overlay.trashedFromSecurity";

/** The battle verdict for one of the two cards. */
type ClashFate = "none" | "beaten" | "stands";

function ClashCard({
  fighter,
  role,
  fate,
  destroyed,
  width,
  lightOwner,
}: {
  fighter: SecurityClashFighter;
  role: "attacker" | "revealed";
  width: number;
  /** `beaten` takes the claw, the shake and the dim; `stands` is emphasized. */
  fate: ClashFate;
  /** An effect took this card out of the stack rather than a check flipping it. */
  destroyed: boolean;
  lightOwner?: SecurityClashScene["lightOwner"] & { id: string };
}) {
  return (
    <figure className="battle-clash__card" data-role={role} data-side={fighter.side} data-fate={fate}>
      <div className="battle-clash__frame">
        {role === "revealed" ? (
          <CardBurst variant="play" color="Blue" className="battle-security-reveal-light" particleLight={false} />
        ) : null}
        <div className="battle-clash__art">
          <CardFull cardId={fighter.cardId} artId={fighter.artId} width={width} />
        </div>
        {/* Drawn outside the art box, which clips its own entrance: the shards and
            the claw both reach past the card's edge. */}
        {destroyed ? (
          <span className="battle-clash__shatter" aria-hidden="true">
            <CardShatter
              cardId={fighter.cardId}
              artId={fighter.artId}
              width={width}
              color={clashShatterColor(fighter.cardId)}
              lightOwner={lightOwner}
            />
          </span>
        ) : null}
        {fate === "beaten" ? <ClawSlash /> : null}
      </div>
      {destroyed || fighter.dp === undefined ? null : (
        <figcaption className="battle-clash__dp">{fighter.dp.toLocaleString()} DP</figcaption>
      )}
    </figure>
  );
}

/**
 * The verdict each card takes, straight from the server's DP compare. Whichever side
 * lost gets the claw, the shake and the dim, and the side that survived is emphasized
 * — both directions, and a tie beats both. No DP is compared here: the figures on the
 * cards are printed values, not the live ones the engine battled with.
 *
 * With no compare published there is no verdict to draw, so neither card is marked.
 */
function clashFate(scene: SecurityClashScene, role: "attacker" | "revealed"): ClashFate {
  if (scene.resolution !== "battle" || scene.loser === undefined) return "none";
  const lost = role === "attacker" ? scene.loser.attacker : scene.loser.revealed;
  return lost ? "beaten" : "stands";
}

/** The revealed card breaks in its own colour, the way a deleted permanent does. */
function clashShatterColor(cardId: string): ColorName {
  return colorKey(getCardDefinition(cardId)?.colors[0]);
}

export function SecurityClash({ scene, board }: { scene: SecurityClashScene; board?: HTMLElement | null }) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [duel, setDuel] = useState<SecurityDuelPlacement | null>(null);
  const lightOwner = useMemo(
    () => (scene.lightOwner ? { ...scene.lightOwner, id: `security-light-${scene.key}-revealed` } : undefined),
    [scene.lightOwner, scene.key],
  );
  useLayoutEffect(() => {
    const layer = rootRef.current;
    const art = rootRef.current?.querySelector<HTMLElement>('[data-role="revealed"] .battle-clash__frame');
    if (!board || !layer || !art) return;
    const card = { width: art.offsetWidth, height: art.offsetHeight };
    setDuel(measureSecurityDuel({ board, layer, scene, card }));
  }, [scene.key]);
  const destroyed = scene.cause === "destruction";
  const loser = scene.resolution === "battle" ? scene.loser : undefined;
  const draw = loser?.attacker === true && loser.revealed;
  const winner =
    !loser || loser.attacker === loser.revealed ? undefined : loser.attacker ? scene.revealed : scene.attacker;
  const outcomeAt = scene.outcomeAtMs === undefined ? undefined : `${scene.outcomeAtMs}ms`;
  const revealedName = getCardName(scene.revealed.cardId);
  return (
    <div
      ref={rootRef}
      className="battle-clash"
      data-testid="security-clash"
      data-scene-key={scene.key}
      data-resolution={scene.resolution}
      data-cause={scene.cause ?? "check"}
      data-departing={scene.departing ? "true" : undefined}
      data-exiting={scene.exiting ? "true" : undefined}
      data-revealed-ready={scene.revealedReady ? "true" : undefined}
      data-duel={duel ? "true" : undefined}
      // A scene that names its own outcome beat runs the break and the fade behind it from
      // that moment: zero for a check that held on stage while it resolved and has already
      // spent the lead-in, and the shorter destruction beat for a card no attacker faced.
      style={
        {
          ...(outcomeAt ? { "--t-clash-outcome-at": outcomeAt } : {}),
          ...(destroyed ? { "--t-clash-outcome": `${TIMINGS.cardShatter}ms` } : {}),
          ...(duel ? { "--duel-x": `${duel.x}px`, "--duel-y": `${duel.y}px` } : {}),
        } as CSSProperties
      }
      role="status"
      aria-live="assertive"
      aria-label={destroyed ? `${t(DESTRUCTION_ROLE_KEY)}: ${revealedName}` : undefined}
    >
      {duel?.field ? <div className="battle-clash__shade" style={duel.field} aria-hidden="true" /> : null}
      {duel?.attackerFace && loser?.attacker ? <AttackerClaw face={duel.attackerFace} /> : null}
      <div className="battle-clash__stage">
        {orderSecurityClashFighters(scene).map(({ role, fighter }) =>
          duel && role === "attacker" ? null : (
            <ClashCard
              key={role}
              fighter={fighter}
              role={role}
              fate={clashFate(scene, role)}
              destroyed={destroyed}
              width={destroyed ? DESTROYED_CARD_WIDTH : CLASH_CARD_WIDTH}
              lightOwner={role === "revealed" ? lightOwner : undefined}
            />
          ),
        )}
      </div>
      {destroyed ? null : (
        <p className="aegis-sr-only">
          {winner
            ? t("overlay.clashWinner", { name: getCardName(winner.cardId) })
            : t(draw ? "overlay.clashDraw" : RESOLUTION_LABEL_KEYS[scene.resolution])}
        </p>
      )}
    </div>
  );
}

/**
 * The light that washes in from the defending player's edge of the board while their
 * shield breaks. Pure decoration: it says whose security is being spent without the
 * viewer having to find the shield badge.
 */
export function SecurityEdgeFlash({ scene }: { scene: SecurityBreakScene }) {
  return (
    <div
      className={`battle-edge-flash battle-edge-flash--${scene.side}`}
      data-testid="security-edge-flash"
      data-side={scene.side}
      aria-hidden="true"
    />
  );
}

/**
 * A revealed security card that resolves an effect, held on the half of the screen the
 * side panels do not occupy while its effect notice reads next to it (the notice is
 * mirrored to the same half by `noticeAnchor`, so the two are one moment).
 */
export function SecurityBranch({
  scene,
  compact = false,
  stowed = false,
}: {
  scene: SecurityBranchScene;
  compact?: boolean;
  stowed?: boolean;
}) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const [transfer, setTransfer] = useState<CSSProperties | null>(null);
  const securityDock = scene.source !== "option" && scene.state === "docked";
  const openCard = useCardOpener();
  useLayoutEffect(() => {
    if (scene.source === "option" || scene.state !== "docked") return;
    const root = rootRef.current;
    const art = artRef.current;
    if (!root || !art) return;
    const source = root.parentElement?.querySelector<HTMLElement>(
      `.battle-clash[data-scene-key="${scene.key}"][data-departing="true"] .battle-clash__card[data-role="revealed"] .battle-clash__art`,
    );
    const from = source?.getBoundingClientRect();
    const to = art.getBoundingClientRect();
    setTransfer(
      from && to.width > 0 && to.height > 0
        ? ({
            "--security-dock-x": `${from.x + from.width / 2 - to.x - to.width / 2}px`,
            "--security-dock-y": `${from.y + from.height / 2 - to.y - to.height / 2}px`,
            "--security-dock-scale-x": from.width / to.width,
            "--security-dock-scale-y": from.height / to.height,
          } as CSSProperties)
        : {},
    );
    // A closing state retains the completed transfer rather than measuring a new origin.
  }, [scene.key, scene.source, scene.state]);
  const revealedName = getCardName(scene.cardId);
  return (
    <div
      className="battle-security-branch"
      ref={rootRef}
      data-testid="security-branch"
      data-side={scene.side}
      data-source={scene.source ?? "security"}
      data-compact={compact || undefined}
      data-stowed={stowed || undefined}
      // The dock is open-ended, so its slide-in and its exit are two animations rather
      // than one fixed clip: the state says which of them the card is playing.
      data-state={scene.state}
      data-transfer={transfer ? "ready" : securityDock ? "measuring" : undefined}
      style={transfer ?? undefined}
      role="status"
    >
      <figure className="battle-security-branch__frame">
        <div ref={artRef} className="battle-security-branch__art">
          {openCard ? (
            <button
              type="button"
              className="battle-security-branch__open"
              aria-label={t("feed.openCard", { card: revealedName })}
              onClick={() => openCard(scene.cardId, scene.artId)}
            >
              <CardFull cardId={scene.cardId} artId={scene.artId} width={compact ? 92 : BRANCH_CARD_WIDTH} />
            </button>
          ) : (
            <CardFull cardId={scene.cardId} artId={scene.artId} width={compact ? 92 : BRANCH_CARD_WIDTH} />
          )}
        </div>
        <figcaption className="battle-security-branch__caption">
          {scene.source === "option" ? t("overlay.optionResolving") : t("overlay.securityResolving")}
          <br />
          {revealedName}
        </figcaption>
      </figure>
    </div>
  );
}
