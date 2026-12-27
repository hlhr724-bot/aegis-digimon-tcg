import { decisionToneStyle } from "@/game/overlay/decisionToneStyle";
import { useId, useState } from "react";
import { getCardDefinition, type AssemblyRequirement } from "@aegis/shared";
import { Button, IconButton } from "../../../design/primitives";
import { Icons } from "../../../design/icons";
import { useTranslation, type Translate } from "../../../i18n";
import {
  assemblyNeededCount,
  completedAssemblyRequirement,
  eligibleAssemblyCandidateIds,
} from "../../assemblyMaterialSelection";
import { CardArt } from "../CardArt";
import { printedCardName } from "../printedCardName";
import { Scrim } from "../Scrim";
import type { AssemblyCandidate } from "../types";
import { useEffectPromptFocus } from "./useEffectPromptFocus";
import { useBoardPreview } from "./useBoardPreview";
import { DecisionViewBoardButton } from "./DecisionViewBoardButton";
import { DecisionActionBar } from "@/game/overlay/choice/DecisionActionBar";
import { PHONE_PROMPT_QUERY, useMediaQuery } from "@/design/useMediaQuery";
import { MaterialCandidateTile } from "@/game/overlay/choice/MaterialCandidateTile";
import "../effectPromptFamily.css";

/** Human-readable label for one Assembly material slot. */
function assemblySlotLabel(slot: AssemblyRequirement["materials"][number], t: Translate): string {
  if (slot.desc) return slot.desc;
  const parts: string[] = [];
  if (slot.kinds?.some((kind) => kind !== "Digimon")) parts.push(slot.kinds.join("/"));
  if (slot.namesExact?.length) parts.push(slot.namesExact.map((exactName) => `[${exactName}]`).join("/"));
  if (slot.names?.length) parts.push(slot.names.join("/"));
  if (slot.traits?.length) parts.push(`[${slot.traits.join("/")}]`);
  if (slot.nameOrTrait?.length) parts.push(slot.nameOrTrait.map((ref) => ref.tokens.join("/")).join(" or "));
  if (slot.colors?.length) parts.push(slot.colors.join("/"));
  if (slot.level !== undefined) parts.push(`Lv.${slot.level}`);
  else if (slot.levelMin !== undefined || slot.levelMax !== undefined)
    parts.push(`Lv.${slot.levelMin ?? "?"}–${slot.levelMax ?? "?"}`);
  if (slot.dpMax !== undefined) {
    parts.push(`≤ ${slot.dpMax} DP`);
  }
  if (slot.differentNames) parts.push(t("overlay.xrosDifferentNames"));
  if (slot.differentLevels) parts.push(t("overlay.assemblyDifferentLevels"));
  if (slot.differentColors) parts.push(t("overlay.assemblyDifferentColors"));
  if (slot.differentCardNumbers) parts.push(t("overlay.assemblyDifferentCardNumbers"));
  const label = parts.length ? parts.join(" ") : t("overlay.xrosAnyCard");
  return slot.count > 1 ? `${slot.count} × ${label}` : label;
}

/**
 * Overlay shown when the player plays a card with an Assembly requirement (§7-3) and the
 * trash holds enough qualifying cards. Unlike DigiXros the count is exact: confirm unlocks
 * only once the picks complete one whole recipe. A card may print alternative recipes;
 * the completed one sets the reduction. The server validates the declaration; this is
 * best-effort client-side filtering.
 */
export function AssemblyMaterialOverlay({
  playingCardId,
  requirements,
  playCostReductionBlocked = false,
  candidates,
  onConfirm,
  onSkip,
  onCancel,
}: {
  playingCardId: string;
  requirements: readonly AssemblyRequirement[];
  playCostReductionBlocked?: boolean;
  candidates: AssemblyCandidate[];
  /** Play with the picked trash materials, in pick order (§7-3-2-6 stacking order). */
  onConfirm: (materialInstanceIds: string[]) => void;
  /** Play the card normally at full cost. */
  onSkip: () => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const { isViewingBoard, openBoard, boardReturn } = useBoardPreview();
  const phone = useMediaQuery(PHONE_PROMPT_QUERY);
  const focusProps = useEffectPromptFocus(isViewingBoard);
  const [picks, setPicks] = useState<string[]>([]);
  const candidateDefinitions = candidates.flatMap((candidate) => {
    const definition = getCardDefinition(candidate.cardId);
    return definition === undefined ? [] : [{ instanceId: candidate.instanceId, definition }];
  });
  const playing = getCardDefinition(playingCardId);
  const eligibleIds = eligibleAssemblyCandidateIds(requirements, candidateDefinitions, picks, playing);
  const completed = completedAssemblyRequirement(requirements, candidateDefinitions, picks, playing);
  const needed = assemblyNeededCount(requirements, candidateDefinitions, picks, playing);
  const recipeLabels = requirements.map((requirement) =>
    requirement.materials.map((slot) => assemblySlotLabel(slot, t)).join(" × "),
  );
  const reduction = playCostReductionBlocked ? 0 : ((completed ?? requirements[0])?.reduceCost ?? 0);
  const reducedCost = Math.max(0, (playing?.playCost ?? 0) - reduction);

  const toggle = (instanceId: string) => {
    setPicks((prev) => (prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId]));
  };

  if (isViewingBoard) return boardReturn;
  const skip = (
    <Button variant="secondary" onClick={onSkip}>
      {t("overlay.assemblyPlayWithout")}
    </Button>
  );
  const confirm = (
    <Button icon={Icons.Sparkles} disabled={completed === undefined} onClick={() => onConfirm(picks)}>
      {t(needed === 1 ? "overlay.assemblyConfirmOne" : "overlay.assemblyConfirm", { count: needed })}
    </Button>
  );
  return (
    <Scrim className="game-modal effect-prompt-layer">
      <div
        {...focusProps}
        className="game-modal__panel effect-prompt-family material-prompt assembly-prompt"
        data-prompt-surface="center"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        style={{
          ...decisionToneStyle({ cardId: playingCardId }),
          maxWidth: 640,
          width: "100%",
          background: "var(--ds-sheet)",
          borderRadius: 18,
          border: "1px solid var(--ds-line)",
          boxShadow: "var(--ds-shadow-raise)",
          padding: 24,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div className="material-prompt__header">
          <span className="mobile-prompt-art">
            <CardArt cardId={playingCardId} width={64} />
          </span>
          <div>
            <div
              id={titleId}
              style={{ fontFamily: "var(--ds-font-display)", fontWeight: 800, fontSize: 18, color: "var(--ds-text)" }}
            >
              {t("overlay.assemblyTitle", { name: printedCardName(playingCardId) })}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--ds-text-3)", marginTop: 2 }}>
              {t("overlay.assemblyDetail", { reduction, cost: reducedCost })}
            </div>
            <div className="assembly-prompt__recipe">
              {recipeLabels.length > 0 ? t("overlay.xrosAccepted", { slots: recipeLabels.join(" / ") }) : null}
            </div>
          </div>
          <div className="material-prompt__header-actions">
            {phone ? null : <DecisionViewBoardButton size="sm" onOpenBoard={openBoard} />}
            {onCancel ? (
              <IconButton
                variant="ghost"
                size="sm"
                label={t("common.cancel")}
                title={t("common.cancel")}
                data-arena-cancel
                onClick={onCancel}
              >
                <Icons.X size={18} />
              </IconButton>
            ) : null}
          </div>
        </div>

        <div className="material-prompt__body">
          {candidates.length === 0 ? (
            <div style={{ padding: "14px 0", textAlign: "center", fontSize: 13, color: "var(--ds-text-off)" }}>
              {t("overlay.assemblyNoMaterials")}
            </div>
          ) : (
            <div className="material-prompt__grid">
              {candidates.map((candidate) => {
                const selected = picks.includes(candidate.instanceId);
                const disabled = !selected && !eligibleIds.has(candidate.instanceId);
                const accessibleName = t("overlay.xrosMaterialLabel", {
                  name: printedCardName(candidate.cardId),
                  zone: t("overlay.zone.trash"),
                });
                return (
                  <MaterialCandidateTile
                    key={candidate.instanceId}
                    cardId={candidate.cardId}
                    artId={candidate.artId}
                    accessibleName={accessibleName}
                    caption={selected ? `${picks.indexOf(candidate.instanceId) + 1}` : t("overlay.zone.trash")}
                    selected={selected}
                    disabled={disabled}
                    onToggle={() => toggle(candidate.instanceId)}
                  />
                );
              })}
            </div>
          )}
          <span className="material-prompt__status" role="status">
            {t("overlay.assemblySelected", { count: picks.length, needed })}
          </span>
        </div>
        <div className="material-prompt__footer material-prompt__footer--status">
          <DecisionActionBar
            onOpenBoard={openBoard}
            secondary={skip}
            primary={confirm}
            desktop={
              <div className="game-actions-row">
                {skip}
                {confirm}
              </div>
            }
          />
        </div>
      </div>
    </Scrim>
  );
}
