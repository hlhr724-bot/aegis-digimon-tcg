import { OpenDecisionCardButton } from "@/game/overlay/choice/OpenDecisionCardButton";
import { DecisionCardCaption } from "@/game/overlay/choice/DecisionCardCaption";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useRef, useState, type ReactNode } from "react";
import { ContentBelowCue } from "@/game/overlay/choice/ContentBelowCue";
import { CardBack, CardFull } from "../../../design/cards";
import { NARROW_DIALOG_QUERY, TOUCH_LAYOUT_QUERY, useMediaQuery } from "../../../design/useMediaQuery";
import { Icons } from "../../../design/icons";
import { useTranslation } from "../../../i18n";

import type { PendingFateBadge } from "../../pendingFate";
import type { CandidateZone } from "../../decisionModel";
import { abstractTargetLabel, cardCopyLabelsByInstance } from "./decisionCandidateLabels";
import type { DecisionCandidate } from "./decisionTypes";
import { playCostBudgetAllowsCandidate } from "./decisionPlayCost";
import { dpBudgetAllowsCandidate } from "./decisionDpBudget";
import { DecisionScrollRow } from "@/game/overlay/choice/DecisionScrollRow";
import { compareCardIdsByLevel } from "@/game/overlay/viewer/compareCardIdsByLevel";
import { compareCardIdsByName } from "@/game/overlay/viewer/compareCardIdsByName";
import { useFieldReferenceVisible } from "@/design/fieldReference/useFieldReferenceVisible";
import { formatFieldReference } from "@/design/fieldReference/formatFieldReference";

const MAX_PIPS = 6;

/** The grid of selectable targets for a `chooseTargets` / `selectCards` decision. */
export function DecisionCandidateGrid({
  candidates,
  picks,
  min,
  max,
  maxTotalPlayCost,
  selectedPlayCost,
  withinPlayCostBudget,
  maxTotalDP,
  selectedDP,
  sourcePicker = false,
  fateBadge,
  onTogglePick,
}: {
  candidates: readonly DecisionCandidate[];
  picks: readonly string[];
  min: number;
  max: number;
  maxTotalPlayCost?: number;
  selectedPlayCost: number;
  withinPlayCostBudget: boolean;
  maxTotalDP?: number;
  selectedDP: number;
  sourcePicker?: boolean;
  fateBadge?: PendingFateBadge;
  onTogglePick: (instanceId: string) => void;
}) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const narrowDialog = useMediaQuery(NARROW_DIALOG_QUERY);
  const touchLayout = useMediaQuery(TOUCH_LAYOUT_QUERY);
  const fieldReferenceVisible = useFieldReferenceVisible();
  // Three tiles plus their gaps and the row's own badge gutter have to clear the
  // sheet's padding; on a phone narrower than the grid's breakpoint they only do
  // at the smaller size, and below that the row wraps rather than being clipped.
  let displayedCardWidth = 112;
  if (touchLayout) displayedCardWidth = 104;
  if (narrowDialog) displayedCardWidth = 96;
  const cardCopyLabels = cardCopyLabelsByInstance({ candidates, t });
  const namesSourceHosts =
    !sourcePicker &&
    new Set(candidates.flatMap((candidate) => (candidate.hostCardId ? [candidate.hostPermanentId] : []))).size > 1;
  // A prompt that reaches into two zones at once (a hand and a trash, say) is
  // unreadable as one undivided row, so each zone gets its own titled section;
  // a single-zone prompt keeps the plain grid it always had.
  const [openingRanks] = useState(
    () =>
      new Map(
        [...candidates]
          .sort(
            (a, b) => Number(isCandidateSelectable(b)) - Number(isCandidateSelectable(a)) || compareTrashRecency(a, b),
          )
          .map((cand, index) => [cand.instanceId, index]),
      ),
  );
  const [trashSort, setTrashSort] = useState<TrashSort>("recent");
  const rankOf = (cand: DecisionCandidate) => openingRanks.get(cand.instanceId) ?? openingRanks.size;
  const mixesSecurityTarget =
    candidates.length > 1 && candidates.some(({ instanceId }) => abstractTargetLabel({ instanceId, t }));
  const candidateGroups = mixesSecurityTarget
    ? [{ zone: undefined, items: [...candidates] }]
    : candidateZoneGroups(candidates);
  const zoneGroups = candidateGroups.map((group) => ({
    ...group,
    items: [...group.items].sort(
      (a, b) => (isTrashZone(group.zone) ? compareCandidatesBy(trashSort, a, b) : 0) || rankOf(a) - rankOf(b),
    ),
  }));
  const sortsTrash = zoneGroups.some(
    (group) => isTrashZone(group.zone) && group.items.filter((cand) => cand.cardId).length > 1,
  );

  function isCandidateSelectable(cand: DecisionCandidate) {
    return (
      cand.selectable !== false &&
      playCostBudgetAllowsCandidate({
        candidateInstanceId: cand.instanceId,
        picks,
        candidates,
        maxTotalPlayCost,
      }) &&
      dpBudgetAllowsCandidate({
        candidateInstanceId: cand.instanceId,
        picks,
        maxTotalDP,
        dpOf: (id) => candidates.find((candidate) => candidate.instanceId === id)?.currentDP,
      })
    );
  }

  return (
    <div ref={listRef} className="decision-overlay__selection" style={{ marginBottom: 18 }}>
      <div
        className="decision-overlay__selection-count"
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--ds-text-3)",
          marginBottom: 10,
        }}
      >
        {t("overlay.selectTargets", {
          range: min === max ? max : `${min}–${max}`,
        })}
        <span className="decision-overlay__chosen" data-any={picks.length > 0 || undefined}>
          {max <= MAX_PIPS ? (
            <span className="decision-overlay__pips" aria-hidden="true">
              {Array.from({ length: max }, (_, index) => (
                <i key={index} data-filled={index < picks.length || undefined} />
              ))}
            </span>
          ) : null}
          <span>{t("overlay.chosen", { count: picks.length })}</span>
        </span>
      </div>
      {maxTotalPlayCost !== undefined ? (
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: withinPlayCostBudget ? "var(--ds-text-2)" : "var(--ds-danger)",
            marginBottom: 10,
          }}
        >
          {t("overlay.playCostBudget", {
            selected: selectedPlayCost,
            max: maxTotalPlayCost,
          })}
        </div>
      ) : null}
      {maxTotalDP !== undefined ? (
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: selectedDP <= maxTotalDP ? "var(--ds-text-2)" : "var(--ds-danger)",
            marginBottom: 10,
          }}
        >
          {t("overlay.dpBudget", { selected: selectedDP.toLocaleString(), max: maxTotalDP.toLocaleString() })}
        </div>
      ) : null}
      {sortsTrash ? (
        <label className="trash-viewer__sort" style={{ marginBottom: 10 }}>
          {t("overlay.trashSort")}
          <select value={trashSort} onChange={(event) => setTrashSort(event.target.value as TrashSort)}>
            <option value="recent">{t("overlay.trashSortRecent")}</option>
            <option value="name">{t("overlay.trashSortName")}</option>
            <option value="level">{t("overlay.trashSortLevel")}</option>
          </select>
        </label>
      ) : null}
      <div
        className={
          zoneGroups.length > 1 ? "decision-overlay__zones decision-overlay__zones--mixed" : "decision-overlay__zones"
        }
      >
        {zoneGroups.map(({ zone, items }) => (
          <div className="decision-overlay__zone" key={zone ?? "ungrouped"}>
            {zoneGroups.length > 1 ? (
              <div className="decision-overlay__zone-heading">
                <span>{zone ? t(`overlay.candidateZone.${zone}` as const) : t("overlay.candidateZone.other")}</span>
                <span>{items.length}</span>
              </div>
            ) : null}
            {/* Past six options a row would wrap into rows taller than the sheet, so it
              becomes one scrolling row with a visible track instead (reference #110). */}
            <CandidateRow scrolls={items.length > 6}>
              {items.map((cand) => {
                const on = picks.includes(cand.instanceId);
                const selectable = isCandidateSelectable(cand);
                const abstractLabel = abstractTargetLabel({
                  instanceId: cand.instanceId,
                  t,
                });
                const compactSecurity = abstractLabel !== undefined && !mixesSecurityTarget;
                const pendingLabel =
                  cand.pendingEffect && cand.cardId && (cand.zone === "trash" || cand.zone === "opponentTrash")
                    ? t("overlay.pendingEffect")
                    : undefined;
                const usedLabel = cand.oncePerTurnUsed && cand.cardId ? t("overlay.inheritedUsed") : undefined;
                const copyLabel = cardCopyLabels.get(cand.instanceId);
                const fieldReference =
                  fieldReferenceVisible && cand.fieldPermanentId
                    ? formatFieldReference(cand.fieldPermanentId)
                    : undefined;
                const sourceLabel =
                  cand.sourceCount === undefined
                    ? undefined
                    : t(cand.sourceCount === 1 ? "overlay.sourceCountOne" : "overlay.sourceCountMany", {
                        count: cand.sourceCount,
                      });
                const liveLabels = [
                  pendingLabel,
                  usedLabel,
                  cand.trashOriginCardId
                    ? t("overlay.trashedFromSources", { name: getCardName(cand.trashOriginCardId) })
                    : undefined,
                  cand.currentDP === undefined ? undefined : `${cand.currentDP.toLocaleString()} DP`,
                  cand.isSuspended === true ? t("overlay.suspended") : undefined,
                  sourceLabel,
                  namesSourceHosts && cand.hostCardId ? getCardName(cand.hostCardId) : undefined,
                ].filter((label): label is string => label !== undefined);
                return (
                  <div key={cand.instanceId} className="decision-candidate-tile">
                    <button
                      className={`decision-overlay__candidate${compactSecurity ? " decision-overlay__candidate--security" : ""}`}
                      data-instance-id={cand.instanceId}
                      type="button"
                      aria-label={`${abstractLabel ?? (cand.cardId ? getCardName(cand.cardId) : t("overlay.card"))}${liveLabels.length ? `, ${liveLabels.join(", ")}` : ""}${copyLabel ? `, ${copyLabel}` : ""}${fieldReference ? `, ${fieldReference}` : ""}${on ? t("overlay.selected") : ""}`}
                      aria-pressed={on}
                      disabled={!selectable}
                      key={cand.instanceId}
                      style={{
                        width: compactSecurity ? undefined : displayedCardWidth,
                        cursor: selectable ? "pointer" : "not-allowed",
                        opacity: selectable ? 1 : 0.4,
                        filter: selectable ? "none" : "grayscale(0.85)",
                      }}
                      onClick={() => selectable && onTogglePick(cand.instanceId)}
                    >
                      {compactSecurity ? (
                        <span className="decision-security-target">
                          <CardBack width={48} useSelectedSleeve={false} />
                          <span>{abstractLabel}</span>
                          {on ? <Icons.Check size={18} aria-hidden="true" /> : null}
                        </span>
                      ) : abstractLabel ? (
                        <>
                          <CardBack width={displayedCardWidth} useSelectedSleeve={false} />
                          <span className="decision-overlay__candidate-name">{abstractLabel}</span>
                        </>
                      ) : (
                        <CardFull
                          cardId={cand.cardId ?? ""}
                          artId={cand.artId}
                          width={displayedCardWidth}
                          selected={on}
                        />
                      )}
                      {cand.cardId && !abstractLabel ? <DecisionCardCaption cardId={cand.cardId} /> : null}
                      {fieldReference && isFieldZone(cand.zone) && !abstractLabel ? (
                        <span className="decision-overlay__candidate-identity" aria-hidden="true">
                          {fieldReference}
                        </span>
                      ) : null}
                      {copyLabel ? (
                        <span className="decision-overlay__candidate-copy" aria-hidden="true">
                          {copyLabel}
                        </span>
                      ) : null}
                      {namesSourceHosts && cand.hostCardId ? (
                        <span className="decision-overlay__source-host" data-host-permanent-id={cand.hostPermanentId}>
                          {getCardName(cand.hostCardId)}
                        </span>
                      ) : null}
                      {pendingLabel || usedLabel || cand.trashOriginCardId ? (
                        <span className="decision-overlay__candidate-details" aria-hidden="true">
                          {pendingLabel ? (
                            <span className="decision-overlay__pending-effect">{pendingLabel}</span>
                          ) : null}
                          {usedLabel ? <span className="decision-overlay__used-effect">{usedLabel}</span> : null}
                          {cand.trashOriginCardId ? (
                            <span>
                              {t("overlay.trashedFromSources", { name: getCardName(cand.trashOriginCardId) })}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                      {on && max > 1 ? (
                        <span className="decision-overlay__order-badge" aria-hidden="true">
                          {picks.indexOf(cand.instanceId) + 1}
                        </span>
                      ) : null}
                      {selectable && !compactSecurity && max === 1 ? (
                        <span className="decision-overlay__pick-mark" data-picked={on} aria-hidden="true">
                          {on ? <Icons.Check size={14} /> : null}
                        </span>
                      ) : null}
                      {/* What the effect will do to this card, once it has been
                  chosen. Server truth: `options.targetFate` is projected from
                  the IR action that raised the prompt, so the badge never
                  guesses an outcome out of the prompt's English. */}
                      {on && fateBadge ? (
                        <span
                          className={`game-fate-badge game-fate-badge--${fateBadge.tone} decision-overlay__fate`}
                          data-fate={fateBadge.fate}
                          aria-hidden="true"
                        >
                          <i aria-hidden="true">{fateBadge.glyph}</i>
                          {t(fateBadge.labelKey)}
                        </span>
                      ) : null}
                      {!selectable ? (
                        <span
                          style={{
                            position: "absolute",
                            top: 6,
                            right: 6,
                            color: "var(--ds-text-3)",
                            background: "var(--ds-sheet)",
                            borderRadius: "50%",
                          }}
                        >
                          <Icons.Ban size={16} />
                        </span>
                      ) : null}
                    </button>
                    <OpenDecisionCardButton cardId={abstractLabel ? undefined : cand.cardId} artId={cand.artId} />
                  </div>
                );
              })}
            </CandidateRow>
          </div>
        ))}
      </div>
      <ContentBelowCue listRef={listRef} revision={candidates.length} />
    </div>
  );
}

type CandidateRowParams = {
  scrolls: boolean;
  children: ReactNode;
};

function CandidateRow({ scrolls, children }: CandidateRowParams) {
  if (scrolls) {
    return (
      <DecisionScrollRow className="decision-overlay__grid decision-overlay__grid--scroll">
        {children}
      </DecisionScrollRow>
    );
  }
  return <div className="decision-overlay__grid">{children}</div>;
}

function isFieldZone(zone: CandidateZone | undefined): boolean {
  return zone === "battle" || zone === "opponentBattle" || zone === "breeding";
}

function isTrashZone(zone: CandidateZone | undefined): boolean {
  return zone === "trash" || zone === "opponentTrash";
}

function compareTrashRecency(first: DecisionCandidate, second: DecisionCandidate): number {
  if (first.trashPosition === undefined || second.trashPosition === undefined) return 0;
  return second.trashPosition - first.trashPosition;
}

type TrashSort = "recent" | "name" | "level";

function compareCandidatesBy(sort: TrashSort, first: DecisionCandidate, second: DecisionCandidate): number {
  if (sort === "recent") return 0;
  if (!first.cardId || !second.cardId) return Number(!first.cardId) - Number(!second.cardId);
  return sort === "name"
    ? compareCardIdsByName(first.cardId, second.cardId)
    : compareCardIdsByLevel(first.cardId, second.cardId);
}

/** Candidates split by the zone they sit in, each zone keeping the order it arrived in. */
function candidateZoneGroups(
  candidates: readonly DecisionCandidate[],
): { zone: CandidateZone | undefined; items: DecisionCandidate[] }[] {
  const groups: {
    zone: CandidateZone | undefined;
    items: DecisionCandidate[];
  }[] = [];
  for (const candidate of candidates) {
    const group = groups.find((entry) => entry.zone === candidate.zone);
    if (group) group.items.push(candidate);
    else groups.push({ zone: candidate.zone, items: [candidate] });
  }
  return groups;
}
