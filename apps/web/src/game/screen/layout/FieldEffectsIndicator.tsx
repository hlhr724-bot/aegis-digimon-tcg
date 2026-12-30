import { Side } from "@/game/side";
import { useWatchedPlayers } from "@/game/watchedPlayers/useWatchedPlayers";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { CardKind } from "@aegis/shared/schema/enums";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type FieldEffectView } from "@aegis/shared";
import { Layers, Clock } from "lucide-react";
import { fieldEffectExpiry } from "@/game/fieldEffectExpiry";
import { isHarmfulFieldEffect } from "@/game/isHarmfulFieldEffect";
import { readFieldEffects } from "@/game/readFieldEffects";
import { motionPreference } from "@/design/motion/motionPreference";
import type { CSSProperties } from "react";
import { useTranslation, type TranslationKey } from "../../../i18n";
import "./fieldEffects.css";

const restrictionLabels: Record<string, TranslationKey> = {
  attack: "game.restriction.cannotAttack",
  block: "game.restriction.cannotBlock",
  suspend: "game.restriction.cannotSuspend",
  beSuspended: "game.restriction.cannotSuspend",
  unsuspend: "game.restriction.cannotUnsuspendAtAll",
  digivolve: "game.restriction.cannotDigivolve",
  dpImmune: "game.restriction.protectedFromDpReduction",
  beAffected: "game.restriction.immuneToOpponentEffects",
  beDeleted: "game.restriction.protectedFromEffectDeletion",
  beReturned: "game.restriction.protectedFromEffectReturn",
  playByEffects: "game.restriction.cannotPlayByEffects",
  play: "game.restriction.cannotPlay",
  playOrMove: "game.restriction.cannotPlay",
};

const BADGE_WIDTH = 64;
const BADGE_HEIGHT = 44;
const ORB_GAP = 4;
const LIST_WIDTH = 320;
const LIST_VIEWPORT_GAP = 40;
const LIST_EDGE_GAP = 8;
const SURGE_DURATION = 2600;
const SURGE_GLYPHS = 14;

function fieldEffectSignature(effect: FieldEffectView): string {
  return [effect.kind, effect.sourceCardId, effect.value, effect.amount].join("|");
}

const SEEN_EFFECT_GRACE = 4000;
const seenEffectsBySide = new Map<boolean, Map<string, number>>();

function recordFieldEffects(ownField: boolean, signatures: string[], now: number): boolean {
  const seen = seenEffectsBySide.get(ownField) ?? new Map<string, number>();
  seenEffectsBySide.set(ownField, seen);
  const arrived = signatures.some((signature) => !seen.has(signature));
  for (const [signature, lastPresent] of seen) {
    if (now - lastPresent > SEEN_EFFECT_GRACE) seen.delete(signature);
  }
  for (const signature of signatures) seen.set(signature, now);
  return arrived;
}

type Surge = { key: string; left: number; top: number; width: number; height: number };

type BadgeCorner = { right: number; top: number; opensRight: boolean };

function opensRight(right: number): boolean {
  const listWidth = Math.min(LIST_WIDTH, window.innerWidth - LIST_VIEWPORT_GAP);
  return window.innerWidth - right - listWidth < LIST_EDGE_GAP;
}

type OrbAvoidance = {
  field: Element;
  ownField: boolean;
  right: number;
  top: number;
  badge: HTMLElement | null;
};

function avoidTurnOrb({ field, ownField, right, top, badge }: OrbAvoidance): number {
  const orb = (field.closest(".game-board") ?? field).querySelector(".game-end-turn-orb")?.getBoundingClientRect();
  if (!orb || orb.width === 0) return top;
  const size = badge?.getBoundingClientRect();
  const width = size?.width || BADGE_WIDTH;
  const height = size?.height || BADGE_HEIGHT;
  const badgeRight = window.innerWidth - right;
  const overlapsX = badgeRight > orb.left - ORB_GAP && badgeRight - width < orb.right + ORB_GAP;
  const overlapsY = top + height > orb.top - ORB_GAP && top < orb.bottom + ORB_GAP;
  if (!overlapsX || !overlapsY) return top;
  return ownField ? orb.bottom + ORB_GAP : orb.top - ORB_GAP - height;
}

export function FieldEffectsIndicator({
  json,
  ownField,
  playerNames,
}: {
  json: string | undefined;
  ownField: boolean;
  playerNames: readonly [string, string];
}) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  const effects = readFieldEffects(json);
  const anchor = useRef<HTMLSpanElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const [portalHost, setPortalHost] = useState<HTMLElement>();
  const [corner, setCorner] = useState<BadgeCorner>();
  useLayoutEffect(() => {
    // Fixed positioning escapes battle-row clipping. The badge must stay inside the
    // board: the arena board isolates its own stacking context, so a badge portalled
    // beside it would paint over every notice and prompt inside it.
    setPortalHost(
      anchor.current?.closest<HTMLElement>(".game-board") ??
        anchor.current?.closest<HTMLElement>("#aegis-stage") ??
        document.body,
    );
    const field = anchor.current?.closest(".game-field");
    const row =
      field?.querySelector(`[data-field-effects-anchor="${ownField ? "you" : "opp"}"]`) ??
      field?.querySelector(ownField ? ".game-battle-row--you" : ".game-battle-row--opp");
    if (!row || !field) return;
    function measure() {
      const bounds = row!.getBoundingClientRect();
      const visible = field!.getBoundingClientRect();
      // The outer edge is outside the cards and their paging controls. A portal
      // keeps the touch target clear of row clipping without reserving lane space.
      const compact = window.matchMedia("(max-width: 959px)").matches;
      const right = Math.max(8, window.innerWidth - Math.min(bounds.right, visible.right) + 4);
      const preferredTop = compact ? (ownField ? bounds.bottom - 30 : bounds.top - 28) : bounds.top + 4;
      const top = avoidTurnOrb({ field: field!, ownField, right, top: preferredTop, badge: details.current });
      const next =
        top >= visible.top && top + BADGE_HEIGHT <= visible.bottom
          ? { right, top, opensRight: opensRight(right) }
          : undefined;
      setCorner((previous) =>
        previous?.right === next?.right && previous?.top === next?.top && previous?.opensRight === next?.opensRight
          ? previous
          : next,
      );
    }
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(row);
    observer?.observe(field);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [ownField, effects.length]);
  const harmful = effects.some(isHarmfulFieldEffect);
  const [surge, setSurge] = useState<Surge>();
  useEffect(() => {
    const arrived = recordFieldEffects(ownField, readFieldEffects(json).map(fieldEffectSignature), Date.now());
    if (!json || !arrived || motionPreference.isReduced()) return;
    const board = anchor.current?.closest<HTMLElement>(".game-board");
    const field = anchor.current?.closest(".game-field");
    const row =
      field?.querySelector(`[data-field-effects-anchor="${ownField ? "you" : "opp"}"]`) ??
      field?.querySelector(ownField ? ".game-battle-row--you" : ".game-battle-row--opp");
    if (!board || !row) return;
    const boardRect = board.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    setSurge({
      key: json,
      left: rowRect.left - boardRect.left,
      top: rowRect.top - boardRect.top,
      width: rowRect.width,
      height: rowRect.height,
    });
    const timer = window.setTimeout(() => setSurge(undefined), SURGE_DURATION);
    return () => window.clearTimeout(timer);
  }, [json, ownField]);
  useEffect(() => {
    if (effects.length === 0) return;
    function dismissOutside(event: PointerEvent) {
      const panel = details.current;
      if (panel?.open && event.target instanceof Node && !panel.contains(event.target)) panel.open = false;
    }
    function dismissWithEscape(event: KeyboardEvent) {
      const panel = details.current;
      if (event.key !== "Escape" || event.defaultPrevented || !panel?.open) return;
      panel.open = false;
      // A decision may have taken focus since this explanation opened. Do not
      // send it back behind the modal when that decision handles Escape.
      if (panel.contains(document.activeElement)) {
        panel.querySelector("summary")?.focus();
        event.preventDefault();
      }
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("keydown", dismissWithEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissWithEscape);
    };
  }, [effects.length]);
  const title =
    watchedPlayers?.[ownField ? Side.Viewer : Side.Opponent] ??
    t(ownField ? "game.fieldEffects.yours" : "game.fieldEffects.opponent");
  function label(effect: FieldEffectView): string {
    if (effect.kind === "dp")
      return `DP ${Number(effect.value) >= 0 ? "+" : "−"}${Math.abs(Number(effect.value)).toLocaleString()}`;
    if (
      effect.kind === "restriction" &&
      effect.value === "beAffected" &&
      effect.byOpponentEffectsOnly &&
      effect.fromSourceKind?.length === 1
    ) {
      if (effect.fromSourceKind[0] === CardKind.Digimon) {
        return t("game.restriction.immuneToOpponentDigimonEffects");
      }
      if (effect.fromSourceKind[0] === CardKind.Option) {
        return t("game.restriction.immuneToOpponentOptionEffects");
      }
    }
    if (effect.kind === "restriction")
      return t(restrictionLabels[String(effect.value)] ?? "game.fieldEffects.restriction");
    return `${effect.value}${effect.amount === undefined ? "" : ` ${effect.amount >= 0 ? "+" : "−"}${Math.abs(effect.amount)}`}`;
  }
  function duration(effect: FieldEffectView): string {
    const expiry = fieldEffectExpiry(effect);
    switch (expiry.kind) {
      case "whileActive":
        return t("game.fieldEffects.whileActive");
      case "turnEnd":
        return t(expiry.next ? "game.fieldEffects.untilPlayerNextTurnEnd" : "game.fieldEffects.untilPlayerTurnEnd", {
          player: playerNames[expiry.seat],
        });
      case "attackEnd":
        return t("game.fieldEffects.untilAttackEnd");
      case "battleEnd":
        return t("game.fieldEffects.untilBattleEnd");
      case "activePhase":
        return t("game.fieldEffects.untilActivePhase", { player: playerNames[expiry.seat] });
      case "costCalculated":
        return t("game.fieldEffects.untilCost");
      case "thisTurn":
        return t("game.fieldEffects.untilTurnEnd");
    }
  }
  const summary = effects.length === 1 ? label(effects[0]!) : t("game.fieldEffects.count", { count: effects.length });
  if (effects.length === 0) return null;
  const badge = (
    <details
      ref={details}
      className={`game-field-effects${harmful ? " game-field-effects--warning" : ""}${ownField ? " game-field-effects--own" : ""}${corner?.opensRight ? " game-field-effects--opens-right" : ""}`}
      style={{ position: "fixed", right: corner?.right, top: corner?.top }}
    >
      <summary aria-label={`${title}: ${summary}`}>
        <span key={json} className="game-field-effects__chip">
          <Layers size={17} aria-hidden="true" />
          <span className="game-field-effects__label" aria-hidden="true">
            {summary}
          </span>
          <span key={json} className="game-field-effects__count" aria-hidden="true">
            {effects.length}
          </span>
        </span>
      </summary>
      <ul className="game-field-effects__list" aria-label={title}>
        <li className="game-field-effects__heading">
          <strong>{title}</strong>
          {effects.length > 1 ? <span>{t("game.fieldEffects.count", { count: effects.length })}</span> : null}
        </li>
        {effects.map((effect, index) => (
          <li key={`${effect.sourceCardId}-${effect.kind}-${index}`}>
            <strong>{label(effect)}</strong>
            {effect.sourceCardId ? (
              <span className="game-field-effects__source">
                {getCardName(effect.sourceCardId)} · {effect.sourceCardId}
              </span>
            ) : null}
            {effect.effectText ? <p>{effect.effectText}</p> : null}
            <small>
              <Clock size={12} aria-hidden="true" />
              {duration(effect)}
            </small>
          </li>
        ))}
      </ul>
    </details>
  );
  return (
    <>
      <span ref={anchor} hidden />
      {corner && portalHost ? createPortal(badge, portalHost) : null}
      {surge && portalHost
        ? createPortal(
            <div
              key={surge.key}
              className={`game-field-surge${harmful ? " game-field-surge--harmful" : ""}`}
              style={{ left: surge.left, top: surge.top, width: surge.width, height: surge.height }}
              aria-hidden="true"
            >
              <span className="game-field-surge__wash" />
              {Array.from({ length: SURGE_GLYPHS }, (_, index) => (
                <span
                  key={index}
                  className="game-field-surge__glyph"
                  style={
                    {
                      "--surge-x": `${((index * 37) % 100) + 2}%`,
                      "--surge-delay": `${(index % 7) * 110}ms`,
                      "--surge-size": `${18 + ((index * 13) % 22)}px`,
                    } as CSSProperties
                  }
                >
                  {harmful ? "−" : "+"}
                </span>
              ))}
            </div>,
            portalHost,
          )
        : null}
    </>
  );
}
