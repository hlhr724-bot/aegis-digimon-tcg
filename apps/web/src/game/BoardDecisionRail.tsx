import { getInspectorMarker } from "@/game/getInspectorMarker";
import { decisionToneStyle } from "@/game/overlay/decisionToneStyle";
import { useArenaInputCancel } from "@/game/input/useArenaInputCancel";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { PHONE_PROMPT_QUERY, useMediaQuery } from "@/design/useMediaQuery";
import { EffectStepText } from "@/game/overlay/choice/EffectStepText";
/* Simple actions use the dialog at the chosen prompt position. Hand and field choices use their physical cards;
   other card choices use the central gallery. The pill tells
   the viewer when the opponent is choosing. */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "../design/primitives";
import { CardMini } from "../design/cards";
import { Icons } from "../design/icons";
import { useTranslation, type TranslationKey } from "../i18n";
import { en } from "../i18n/en";
import { useCardOpener } from "./cardLinks";
import { DecisionBoardReturn } from "./overlay/choice/DecisionBoardReturn";
import { DecisionActionBar } from "@/game/overlay/choice/DecisionActionBar";
import { recordViewBoardOrigin } from "@/game/overlay/choice/recordViewBoardOrigin";
import { useIsViewingBoard } from "@/game/overlay/choice/useIsViewingBoard";
import { useEffectPromptFocus } from "./overlay/choice/useEffectPromptFocus";
import "./overlay/fieldDecisionRail.css";
import { usePromptHandSpace, type PromptHandSpace } from "./overlay/choice/usePromptHandSpace";
import { useDecisionSourceMask } from "./overlay/choice/useDecisionSourceMask";
import { useNoticeBandPassThrough } from "./overlay/choice/useNoticeBandPassThrough";
import { PromptMoveHandle } from "./overlay/choice/PromptMoveHandle";
import { useDraggableWindow } from "./chat/useDraggableWindow";
import { useEffectPromptPosition } from "@/game/effectPromptPosition";
import { getBoardPromptSurface } from "@/game/getBoardPromptSurface";
import { LANDSCAPE_PHONE_QUERY } from "@/game/screen/queries";

function useEscapeToDialog(onOpenDialog: (() => void) | undefined) {
  useEffect(() => {
    if (!onOpenDialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onOpenDialog();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenDialog]);
}

/** Hand and field selections use physical cards; other prompts use their own buttons. */
export type BoardPromptVariant = "prompt" | "selection" | "field-selection";

/** A small illustration cue; the full card remains available through its opener. */
const BOARD_PROMPT_ART_WIDTH = 64;
const BOARD_PROMPT_SUBJECT_WIDTH = 48;

const VIEWER_PILES_SELECTOR = ".game-utility-slot--you-deck, .game-utility-slot--you-trash";

/**
 * The card asking the question. With the name gone from the rail, the art is the only
 * route to the card, so it carries the link's role and label rather than being decorative.
 */
function BoardPromptArt({ cardId, width }: { cardId: string; width: number }) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const openCard = useCardOpener();
  const art = (
    <span className="board-prompt__art-crop">
      <CardMini cardId={cardId} width={width} zoomOnHover={false} />
    </span>
  );
  if (!openCard) return <span className="board-prompt__art">{art}</span>;
  return (
    <button
      type="button"
      className="board-prompt__art"
      aria-label={t("feed.openCard", { card: getCardName(cardId) })}
      onClick={() => openCard(cardId)}
    >
      {art}
    </button>
  );
}

function formatBoardClause(text: string) {
  return text.split(/((?<=^|\s|[)）])・[^\n・]+)/).map((line, lineIndex) => {
    const parts = line.split(
      /(\[[^\]\n]+\]|＜[^＞\n]+＞|<[^<>\n]+>|（每回合\d+次）|(?<=[＞>])\s*\([^()\n]+\)|[+−-]?\d+ DP\b)/,
    );
    const content = parts.map((part, index) => {
      if (index % 2 === 0) return part;
      if (/^\s*\(/.test(part)) {
        return (
          <span className="board-prompt__reminder" key={index}>
            {part}
          </span>
        );
      }
      if (/^[＜<]/.test(part))
        return (
          <mark key={index} data-kind="keyword">
            {part}
          </mark>
        );
      if (part.endsWith(" DP"))
        return (
          <strong className="board-prompt__dp" key={index}>
            {part}
          </strong>
        );
      const marker = getInspectorMarker({ text: part });
      return marker ? (
        <mark key={index} data-marker={marker}>
          {part}
        </mark>
      ) : (
        part
      );
    });
    return line.startsWith("・") ? (
      <span className="board-prompt__effect" key={lineIndex}>
        {content}
      </span>
    ) : (
      content
    );
  });
}

export function BoardPromptRail({
  variant,
  sourcePermanentId,
  label,
  art,
  artWidth = BOARD_PROMPT_ART_WIDTH,
  subjectCardId,
  eyebrow,
  prompt,
  clause,
  clauseEmphasis,
  clauseLang,
  detail,
  budgetText,
  handClearance,
  handSpace,
  className,
  onOpenDialog,
  showDialogButton,
  children,
}: {
  variant: BoardPromptVariant;
  sourcePermanentId?: string;
  label: string;
  /** The card asking the question. Its picture says which card this is, so the name does not have to. */
  art?: string;
  artWidth?: number;
  subjectCardId?: string;
  eyebrow?: ReactNode;
  prompt: string;
  clause?: string;
  clauseEmphasis?: string;
  clauseLang?: string;
  detail?: string;
  budgetText?: string;
  handClearance?: number;
  /** On phones, whether the rail stays above the hand only while its cards answer, or always. */
  handSpace?: PromptHandSpace;
  className?: string;
  /** Escape hands the decision back to its dialog whenever this is set. */
  onOpenDialog?: () => void;
  /** Also offer that hand-off as a visible control; only worth it when the dialog shows more than the rail does. */
  showDialogButton?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  useEscapeToDialog(onOpenDialog);
  const [isTextExpanded, setIsTextExpanded] = useState(true);
  const mobile = useMediaQuery(PHONE_PROMPT_QUERY);
  const modal = variant === "prompt";
  const effectPromptPosition = useEffectPromptPosition();
  const surface = getBoardPromptSurface({ variant, position: effectPromptPosition });
  const isTextVisible = modal || !mobile || isTextExpanded;
  const sourceMask = useDecisionSourceMask(modal ? sourcePermanentId : undefined);
  const noticeBand = useNoticeBandPassThrough();
  const focusProps = useEffectPromptFocus(!modal, handSpace);
  usePromptHandSpace(focusProps.ref, !modal && variant !== "selection", handSpace);
  useArenaInputCancel({ ref: focusProps.ref, onCancel: onOpenDialog });
  const drag = useDraggableWindow(focusProps.ref, {
    viewportGutter: 16,
    resetKey: `${variant}:${label}:${sourcePermanentId ?? ""}`,
  });
  return (
    <>
      <div
        className={modal ? "decision-overlay-backdrop" : "board-prompt-scrim"}
        data-variant={variant}
        data-source-permanent-id={sourceMask ? sourcePermanentId : undefined}
        style={modal ? { ...sourceMask, ...noticeBand } : sourceMask}
        aria-hidden
      />
      <section
        className={`board-prompt${variant === "field-selection" ? " combat-prompt" : ""}${className ? ` ${className}` : ""}`}
        aria-label={label}
        role={modal ? "dialog" : "region"}
        aria-modal={modal || undefined}
        {...(modal ? focusProps : {})}
        ref={focusProps.ref}
        data-testid="board-prompt"
        data-variant={variant}
        data-prompt-surface={surface}
        data-text-hidden={!isTextVisible || undefined}
        data-prompt-dragged={drag.position === undefined ? undefined : true}
        style={
          {
            ...decisionToneStyle({ cardId: art }),
            "--decision-hand-clearance": handClearance === undefined ? undefined : `${handClearance}px`,
            "--mobile-prompt-hand-clearance": handClearance === undefined ? undefined : `${handClearance}px`,
            ...(drag.position
              ? {
                  "--effect-prompt-drag-left": `${drag.position.left}px`,
                  "--effect-prompt-drag-top": `${drag.position.top}px`,
                }
              : {}),
          } as CSSProperties
        }
      >
        <div className="board-prompt__grip" aria-hidden />
        {onOpenDialog && showDialogButton ? (
          <Button
            className="board-prompt__back"
            size="sm"
            variant="ghost"
            icon={Icons.ArrowLeft}
            onClick={onOpenDialog}
            aria-label={t("overlay.openDecisionDialog")}
          >
            {t("overlay.openDecisionDialog")}
          </Button>
        ) : null}
        <div className="board-prompt__heading">
          <PromptMoveHandle drag={drag} className="board-prompt__move-handle" tabIndex={-1} />
          {eyebrow ? <p className="board-prompt__eyebrow">{eyebrow}</p> : null}
          {/* Announce the action first; the printed clause supplies its context below. */}
          {subjectCardId ? (
            <div className="board-prompt__text board-prompt__subject" aria-live="polite">
              <CardMini cardId={subjectCardId} width={BOARD_PROMPT_SUBJECT_WIDTH} zoomOnHover={false} />
              <span>{prompt}</span>
            </div>
          ) : (
            <p className="board-prompt__text" aria-live="polite">
              {prompt}
            </p>
          )}
          {clause && !modal && mobile ? (
            <button
              type="button"
              className="board-prompt__toggle-text"
              aria-expanded={isTextVisible}
              onClick={() => setIsTextExpanded((visible) => !visible)}
            >
              {t(isTextVisible ? "overlay.hideEffect" : "overlay.showEffect")}
            </button>
          ) : null}
        </div>
        {/* The clause leads and the art sits beside it, against the top: the text is what
            the player reads, the picture only says which card is asking. */}
        {clause || art ? (
          <div className="board-prompt__body">
            {clause && isTextVisible ? (
              <p className="board-prompt__clause" lang={clauseLang}>
                <EffectStepText
                  text={clause}
                  emphasis={clauseEmphasis}
                  cardId={art}
                  renderText={variant === "field-selection" ? formatBoardClause : undefined}
                />
              </p>
            ) : null}
            {art ? <BoardPromptArt cardId={art} width={artWidth} /> : null}
          </div>
        ) : null}
        {detail ? <p className="board-prompt__detail">{detail}</p> : null}
        {budgetText ? (
          <p className="board-prompt__detail board-prompt__budget" role="status">
            {budgetText}
          </p>
        ) : null}
        <div className="board-prompt__actions">{children}</div>
      </section>
    </>
  );
}

/** `selectCards` answered out of the viewer's hand: the rail counts the picks. */
export function BoardSelectionRail({
  fieldSelection = false,
  attackSelection = false,
  sourceCardId,
  subjectCardId,
  prompt,
  clause,
  clauseEmphasis,
  min,
  max,
  pickCount,
  canConfirm,
  confirmLabel,
  budgetText,
  onConfirm,
  onNoSelection,
  onCancelActivation,
  cancelLabel,
  onOpenDialog,
}: {
  fieldSelection?: boolean;
  /** Attack declarations pick their target on the field even when the only candidate is the opposing player. */
  attackSelection?: boolean;
  /** The card asking for the selection, shown as the same art cue the optional rail uses. */
  sourceCardId?: string;
  subjectCardId?: string;
  prompt: string;
  /** The printed clause that asked for the selection, so the rail carries the same context the dialog did. */
  clause?: string;
  clauseEmphasis?: string;
  min: number;
  max: number;
  pickCount: number;
  canConfirm: boolean;
  /** Names what confirming does, such as the attack it declares, in place of the generic confirm. */
  confirmLabel?: string;
  budgetText?: string;
  onConfirm: () => void;
  onNoSelection: () => void;
  onCancelActivation?: () => void;
  cancelLabel?: string;
  onOpenDialog?: () => void;
}) {
  const { t } = useTranslation();
  const [isViewingBoard, setIsViewingBoard] = useState(false);
  const isBoardViewOpen = useIsViewingBoard();
  const landscapePhone = useMediaQuery(LANDSCAPE_PHONE_QUERY);
  const [handClearance, setHandClearance] = useState<number>();
  const returnControlRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (fieldSelection || attackSelection || isBoardViewOpen) return;
    const hand = document.querySelector<HTMLElement>(".game-hand-dock");
    if (!hand) return;
    const obstacles = [...document.querySelectorAll(landscapePhone ? VIEWER_PILES_SELECTOR : ".game-hand-trash")];
    const update = () => {
      const bounds = [...hand.querySelectorAll<HTMLElement>(".game-hand-card")]
        .map((card) => card.getBoundingClientRect())
        .filter((card) => card.width > 0 && card.height > 0);
      const selectionReserve = Math.max(32, ...bounds.map((card) => card.height * 0.1));
      const handTop = Math.min(hand.getBoundingClientRect().top, ...bounds.map((card) => card.top)) - selectionReserve;
      const obstacleTops = obstacles.map((obstacle) => obstacle.getBoundingClientRect().top);
      setHandClearance(Math.max(0, window.innerHeight - Math.min(handTop, ...obstacleTops)));
    };
    update();
    const obstacleObserver = obstacles.length > 0 ? new ResizeObserver(update) : undefined;
    for (const obstacle of obstacles) obstacleObserver?.observe(obstacle);
    window.addEventListener("resize", update);
    return () => {
      obstacleObserver?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [fieldSelection, attackSelection, isBoardViewOpen, landscapePhone]);

  useEffect(() => {
    if (fieldSelection || attackSelection || isViewingBoard) return;
    const candidate = document.querySelector<HTMLElement>(".game-hand-dock .game-hand-card--pickable");
    candidate?.focus({ preventScroll: true });
    candidate?.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "instant" });
  }, [fieldSelection, attackSelection, isViewingBoard]);

  useEffect(() => {
    if (isViewingBoard) returnControlRef.current?.querySelector("button")?.focus();
  }, [isViewingBoard]);

  const detail = t("overlay.selectedOfRange", { count: pickCount, range: min === max ? `${max}` : `${min}–${max}` });
  const resolvedConfirmLabel =
    confirmLabel ?? t(fieldSelection || attackSelection ? "overlay.confirmTargets" : "overlay.endSelection");

  if (isViewingBoard) {
    return (
      <DecisionBoardReturn
        returnControlRef={returnControlRef}
        onReturn={() => setIsViewingBoard(false)}
        selection={{
          status: detail,
          confirmLabel: resolvedConfirmLabel,
          canConfirm: pickCount > 0 && canConfirm,
          onConfirm,
        }}
      />
    );
  }

  const confirm = (
    <Button full icon={Icons.Check} disabled={pickCount === 0 || !canConfirm} onClick={onConfirm}>
      {resolvedConfirmLabel}
    </Button>
  );
  const decline = (
    <>
      {onCancelActivation ? (
        <Button full variant="ghost" onClick={onCancelActivation}>
          {cancelLabel ?? t("overlay.cancelActivation")}
        </Button>
      ) : null}
      {!onCancelActivation && min === 0 ? (
        <Button full variant="ghost" onClick={onNoSelection}>
          {t(fieldSelection || attackSelection ? "overlay.passNoSelection" : "overlay.noSelection")}
        </Button>
      ) : null}
    </>
  );
  const boardLabel = t(fieldSelection || attackSelection ? "overlay.selectOnBoard" : "overlay.viewBoard");
  const selectionLabel = attackSelection
    ? t("overlay.attackTarget")
    : fieldSelection
      ? t("overlay.confirmTargets")
      : t("overlay.handSelection");
  return (
    <BoardPromptRail
      variant={fieldSelection || attackSelection ? "field-selection" : "selection"}
      className={fieldSelection || attackSelection ? "board-prompt--target-selection" : ""}
      label={selectionLabel}
      eyebrow={selectionLabel}
      art={sourceCardId}
      subjectCardId={subjectCardId}
      prompt={prompt}
      clause={clause}
      clauseEmphasis={clauseEmphasis}
      detail={detail}
      budgetText={budgetText}
      handClearance={handClearance}
      onOpenDialog={fieldSelection ? undefined : onOpenDialog}
    >
      <DecisionActionBar
        onOpenBoard={() => setIsViewingBoard(true)}
        boardLabel={boardLabel}
        secondary={decline}
        primary={confirm}
        desktop={
          <>
            {confirm}
            {decline}
            <Button
              className="board-prompt__select-on-board"
              full
              variant="ghost"
              icon={Icons.Map}
              onClick={(event) => {
                recordViewBoardOrigin({ element: event.currentTarget });
                setIsViewingBoard(true);
              }}
            >
              {boardLabel}
            </Button>
          </>
        }
      />
    </BoardPromptRail>
  );
}

/** A block window is answered from the battle area; the rail only carries context and decline. */
export function BoardBlockPrompt({
  attackerCardId,
  mustBlock,
  onDecline,
}: {
  attackerCardId?: string;
  mustBlock: boolean;
  onDecline: () => void;
}) {
  const { t } = useTranslation();
  const { boardReturn, viewBoard } = useBoardView();
  if (boardReturn) return boardReturn;
  const takeAttack = !mustBlock ? (
    <Button full variant="secondary" icon={Icons.Shield} onClick={onDecline}>
      {t("overlay.takeAttack")}
    </Button>
  ) : null;
  return (
    <BoardPromptRail
      variant="field-selection"
      className="board-prompt--block"
      label={t("overlay.blockWindow")}
      eyebrow={mustBlock ? "＜Collision＞" : "＜Blocker＞"}
      art={attackerCardId}
      prompt={t("overlay.blockChooseCard")}
      clause={en[mustBlock ? "overlay.blockForcedPrompt" : "overlay.blockPrompt"]}
      clauseLang="en"
    >
      <DecisionActionBar
        onOpenBoard={viewBoard}
        secondary={takeAttack}
        desktop={
          <>
            {takeAttack}
            <ViewBoardButton onClick={viewBoard} />
          </>
        }
      />
    </BoardPromptRail>
  );
}

/** Alliance is answered by choosing an eligible Digimon directly in the battle area. */
export function BoardAlliancePrompt({ attackerCardId, onPass }: { attackerCardId?: string; onPass: () => void }) {
  const { t } = useTranslation();
  const [isViewingBoard, setIsViewingBoard] = useState(false);
  const returnControlRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isViewingBoard) returnControlRef.current?.querySelector("button")?.focus();
  }, [isViewingBoard]);

  if (isViewingBoard) {
    return <DecisionBoardReturn returnControlRef={returnControlRef} onReturn={() => setIsViewingBoard(false)} />;
  }
  const pass = (
    <Button variant="secondary" onClick={onPass}>
      {t("overlay.passAlliance")}
    </Button>
  );
  return (
    <BoardPromptRail
      variant="field-selection"
      className="board-prompt--alliance"
      label={t("overlay.allianceWindow")}
      eyebrow="＜Alliance＞"
      art={attackerCardId}
      prompt={t("overlay.allianceChooseCard")}
      clause={en["overlay.alliancePrompt"]}
      clauseLang="en"
    >
      <DecisionActionBar
        onOpenBoard={() => setIsViewingBoard(true)}
        secondary={pass}
        desktop={
          <>
            {pass}
            <Button
              variant="ghost"
              icon={Icons.Map}
              onClick={(event) => {
                recordViewBoardOrigin({ element: event.currentTarget });
                setIsViewingBoard(true);
              }}
            >
              {t("overlay.viewBoard")}
            </Button>
          </>
        }
      />
    </BoardPromptRail>
  );
}

/**
 * A rail's "View board" toggle: while viewing, the rail steps aside for a single Return
 * control, which takes focus so the keyboard can bring the question back.
 */
function useBoardView() {
  const [isViewingBoard, setIsViewingBoard] = useState(false);
  const returnControlRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isViewingBoard) returnControlRef.current?.querySelector("button")?.focus();
  }, [isViewingBoard]);
  const boardReturn = isViewingBoard ? (
    <DecisionBoardReturn returnControlRef={returnControlRef} onReturn={() => setIsViewingBoard(false)} />
  ) : null;
  return { boardReturn, viewBoard: () => setIsViewingBoard(true) };
}

export function ViewBoardButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      full
      variant="ghost"
      icon={Icons.Map}
      onClick={(event) => {
        recordViewBoardOrigin({ element: event.currentTarget });
        onClick();
      }}
    >
      {t("overlay.viewBoard")}
    </Button>
  );
}

/**
 * First step of a one-card pick from several Digimon's digivolution cards: the viewer taps
 * the Digimon on the board, and the dialog then shows only the cards under it.
 */
export function BoardSourceHostPrompt({
  sourceCardId,
  includesTrash = false,
  clause,
  clauseEmphasis,
  onNoSelection,
  onCancel,
}: {
  sourceCardId?: string;
  includesTrash?: boolean;
  clause?: string;
  clauseEmphasis?: string;
  /** Set when the pick may be declined. */
  onNoSelection?: () => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const { boardReturn, viewBoard } = useBoardView();
  if (boardReturn) return boardReturn;
  const decline = (
    <>
      {onCancel ? (
        <Button full variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      ) : null}
      {!onCancel && onNoSelection ? (
        <Button full variant="ghost" onClick={onNoSelection}>
          {t("overlay.noSelection")}
        </Button>
      ) : null}
    </>
  );
  return (
    <BoardPromptRail
      variant="field-selection"
      className="board-prompt--target-selection"
      label={t(includesTrash ? "overlay.chooseSource" : "overlay.chooseSourceHost")}
      eyebrow={t(includesTrash ? "overlay.chooseSource" : "overlay.chooseSourceHost")}
      art={sourceCardId}
      prompt={t(includesTrash ? "overlay.chooseSourcePrompt" : "overlay.chooseSourceHostPrompt")}
      clause={clause}
      clauseEmphasis={clauseEmphasis}
    >
      <DecisionActionBar
        onOpenBoard={viewBoard}
        secondary={decline}
        desktop={
          <>
            {decline}
            <ViewBoardButton onClick={viewBoard} />
          </>
        }
      />
    </BoardPromptRail>
  );
}

/** `optional` answered beside the field: the question over the clause, with Use / Not use. */
export function BoardOptionalPrompt({
  sourceCardId,
  sourcePermanentId,
  prompt,
  contextText,
  clause,
  clauseEmphasis,
  onUse,
  onDecline,
  onOpenDialog,
}: {
  sourceCardId?: string;
  sourcePermanentId?: string;
  prompt?: string;
  /** Additional decision context belongs below the standard activation heading. */
  contextText?: string;
  clause?: string;
  clauseEmphasis?: string;
  onUse: () => void;
  onDecline: () => void;
  onOpenDialog?: () => void;
}) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const { boardReturn, viewBoard } = useBoardView();
  const sourceName = sourceCardId ? getCardName(sourceCardId) : undefined;
  if (boardReturn) return boardReturn;
  const use = (
    <Button className="board-prompt__use" full icon={Icons.Sparkles} onClick={onUse}>
      {t("overlay.use")}
    </Button>
  );
  const decline = (
    <Button className="board-prompt__decline" full variant="secondary" onClick={onDecline}>
      {t("overlay.notUse")}
    </Button>
  );
  return (
    <BoardPromptRail
      variant="prompt"
      sourcePermanentId={sourcePermanentId}
      label={sourceName ? t("overlay.cardEffect", { name: sourceName }) : t("overlay.useEffectPrompt")}
      // The art is the card, so the name below it would only repeat the picture. The link
      // is kept when there is no art to show instead.
      art={sourceCardId}
      prompt={prompt ?? t("overlay.useEffectPrompt")}
      clause={clause ?? contextText}
      clauseEmphasis={clauseEmphasis}
      detail={clause ? contextText : undefined}
      // The dialog shows nothing the rail does not, so Escape is the only way back to it.
      onOpenDialog={onOpenDialog}
    >
      <DecisionActionBar
        onOpenBoard={viewBoard}
        secondary={decline}
        primary={use}
        desktop={
          <>
            {use}
            {decline}
            <ViewBoardButton onClick={viewBoard} />
          </>
        }
      />
    </BoardPromptRail>
  );
}

/**
 * The game is waiting on the opponent. The status comes from public
 * synchronized state (see `opponentStatusKey`), so it needs no extra server
 * signal and leaks nothing about which cards they are choosing.
 */
export function OpponentSelectingPill({ status = "game.opponentIsSelecting" }: { status?: TranslationKey }) {
  const { t } = useTranslation();
  return (
    <div className="board-opponent-pill" role="status" data-testid="opponent-selecting-pill">
      <span className="board-opponent-pill__dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {t(status)}
    </div>
  );
}
