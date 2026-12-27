import { decisionToneStyle } from "@/game/overlay/decisionToneStyle";
import { Button } from "../../../design/primitives";
import { CardFull, CardMini } from "../../../design/cards";
import { Icons } from "@/design/icons";
import { useTranslation } from "../../../i18n";
import { useEffectPromptFocus } from "./useEffectPromptFocus";
import { useBoardPreview } from "./useBoardPreview";
import { DecisionViewBoardButton } from "./DecisionViewBoardButton";
import { DecisionActionBar } from "@/game/overlay/choice/DecisionActionBar";
import "../effectPromptFamily.css";
import { useEffectPromptPosition } from "@/game/effectPromptPosition";

const ROUTE_CARD_WIDTH = 56;

export function ActionConfirmationOverlay({
  cardId,
  baseCardId,
  title,
  detail,
  emphasis,
  showSummary = true,
  confirmLabel,
  alternateLabel,
  onConfirm,
  onAlternate,
  onCancel,
}: {
  cardId: string;
  baseCardId?: string;
  title: string;
  detail: string;
  emphasis?: string;
  showSummary?: boolean;
  confirmLabel: string;
  alternateLabel?: string;
  onConfirm: () => void;
  onAlternate?: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { isViewingBoard, openBoard, boardReturn } = useBoardPreview();
  const focusProps = useEffectPromptFocus(isViewingBoard);
  const effectPromptPosition = useEffectPromptPosition();
  if (isViewingBoard) return boardReturn;
  const emphasisStart = emphasis ? detail.indexOf(emphasis) : -1;
  const confirm = (
    <Button full onClick={onConfirm}>
      {confirmLabel}
    </Button>
  );
  const alternate =
    alternateLabel && onAlternate ? (
      <Button full variant="secondary" onClick={onAlternate}>
        {alternateLabel}
      </Button>
    ) : null;
  const cancel = (
    <Button full variant="ghost" data-arena-cancel onClick={onCancel}>
      {t("common.cancel")}
    </Button>
  );
  return (
    <div className="effect-prompt-layer" onClick={(event) => event.stopPropagation()}>
      <div
        className={`decision-overlay-backdrop${effectPromptPosition === "left" ? " decision-overlay-backdrop--side" : ""}`}
        aria-hidden="true"
      />
      <div
        {...focusProps}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-summary={showSummary || undefined}
        className="game-modal__panel action-confirmation effect-prompt-family"
        data-prompt-surface={effectPromptPosition}
        style={decisionToneStyle({ cardId })}
      >
        {showSummary ? (
          <div className="action-confirmation__header">
            {baseCardId ? (
              <span className="action-confirmation__route" aria-hidden>
                <CardMini cardId={baseCardId} width={ROUTE_CARD_WIDTH} zoomOnHover={false} />
                <Icons.ArrowRight size={18} className="action-confirmation__route-arrow" />
                <CardMini cardId={cardId} width={ROUTE_CARD_WIDTH} zoomOnHover={false} />
              </span>
            ) : (
              <span className="mobile-prompt-art">
                <CardFull cardId={cardId} width={72} zoomOnHover={false} />
              </span>
            )}
            <div className="action-confirmation__copy">
              <h2 className="action-confirmation__title">{title}</h2>
              <p className="action-confirmation__detail">
                {emphasis && emphasisStart >= 0 ? (
                  <>
                    {detail.slice(0, emphasisStart)}
                    <strong className="decision-overlay__effect-step">
                      {detail.slice(emphasisStart, emphasisStart + emphasis.length)}
                    </strong>
                    {detail.slice(emphasisStart + emphasis.length)}
                  </>
                ) : (
                  detail
                )}
              </p>
            </div>
          </div>
        ) : (
          <h2 className="action-confirmation__title">{confirmLabel}</h2>
        )}
        <DecisionActionBar
          onOpenBoard={openBoard}
          secondary={
            <>
              {alternate}
              {cancel}
            </>
          }
          primary={confirm}
          desktop={
            <>
              <div className="game-actions-row">
                {confirm}
                {alternate}
                {cancel}
              </div>
              <div className="effect-prompt-family__board-action">
                <DecisionViewBoardButton onOpenBoard={openBoard} />
              </div>
            </>
          }
        />
      </div>
    </div>
  );
}
