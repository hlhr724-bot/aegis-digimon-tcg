import { SaveState } from "@/customCards/editor/draft/SaveState";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons, type IconComponent } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import type { AppRoute } from "@/routes";
import "@/customCards/editor/cardEditor.css";

type Props = {
  setId: string;
  setName: string;
  title: string;
  displayId: string;
  saveState: SaveState;
  isSaveDisabled: boolean;
  previousNumber: number | undefined;
  nextNumber: number | undefined;
  navigate: (route: AppRoute) => void;
  onDelete?: () => void;
  onSave: () => void;
};

const SAVE_ICONS: Record<SaveState, IconComponent> = {
  new: Icons.Pencil,
  unsaved: Icons.Pencil,
  saving: Icons.Clock,
  saved: Icons.CircleCheck,
  failed: Icons.CircleAlert,
};

export function EditorHeader({
  setId,
  setName,
  title,
  displayId,
  saveState,
  isSaveDisabled,
  previousNumber,
  nextNumber,
  navigate,
  onDelete,
  onSave,
}: Props) {
  const { t } = useTranslation();
  const hasNeighbors = previousNumber !== undefined || nextNumber !== undefined;
  const SaveIcon = SAVE_ICONS[saveState];
  const saveView = Object.values(SaveState).find(({ value }) => value === saveState) ?? SaveState.UNSAVED;

  function openCard(cardNumber: number | undefined) {
    if (cardNumber !== undefined) {
      navigate(customCardsRoutes.editCard({ setId, cardNumber }));
    }
  }

  return (
    <header className="cc-editor-header" data-neighbors={hasNeighbors || undefined}>
      <LabLink className="cc-back-link" route={customCardsRoutes.setWorkspace({ setId })} navigate={navigate}>
        <Icons.ChevronLeft size={18} />
        <span>{setName}</span>
      </LabLink>
      <div className="cc-editor-title">
        <h1>{title}</h1>
        <code>{displayId}</code>
      </div>
      <p className="cc-save-state" data-state={saveState} role="status">
        <SaveIcon size={16} />
        {t(saveView.labelKey)}
      </p>
      <div className="cc-editor-actions">
        {hasNeighbors ? (
          <>
            <IconButton
              variant="ghost"
              label={t("customCards.editor.header.previous")}
              disabled={previousNumber === undefined}
              onClick={() => openCard(previousNumber)}
            >
              <Icons.ChevronLeft size={18} />
            </IconButton>
            <IconButton
              variant="ghost"
              label={t("customCards.editor.header.next")}
              disabled={nextNumber === undefined}
              onClick={() => openCard(nextNumber)}
            >
              <Icons.ChevronRight size={18} />
            </IconButton>
          </>
        ) : null}
        {onDelete ? (
          <IconButton variant="ghost" label={t("customCards.editor.delete.action")} onClick={onDelete}>
            <Icons.Trash size={18} />
          </IconButton>
        ) : null}
        <Button disabled={isSaveDisabled} onClick={onSave}>
          {t("customCards.editor.header.save")}
        </Button>
      </div>
    </header>
  );
}
