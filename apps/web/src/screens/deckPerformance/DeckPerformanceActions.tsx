import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import type { DeckListing } from "@/game/decks";
import { useTranslation } from "@/i18n/useTranslation";
import { DeckImageButton } from "@/screens/DeckImageButton";

type Params = {
  deck: DeckListing;
  active: boolean;
  legal: boolean;
  signedIn: boolean;
  onView: () => void;
  onEdit: () => void;
  onPlay: () => void;
  onSelect: () => void;
  onTest: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveToFolder?: () => void;
  children: ReactNode;
};

export function DeckPerformanceActions({
  deck,
  active,
  legal,
  signedIn,
  onView,
  onEdit,
  onPlay,
  onSelect,
  onTest,
  onDuplicate,
  onDelete,
  onMoveToFolder,
  children,
}: Params) {
  const { t } = useTranslation();
  const menuLabel = t("deck.performance.actions", { name: deck.name });
  return (
    <div className="deck-performance-actions" role="cell">
      <Button
        variant={legal ? "secondary" : "primary"}
        className="deck-performance-actions__edit"
        icon={Icons.Pencil}
        aria-label={t("common.edit")}
        title={t("common.edit")}
        onClick={onEdit}
      >
        <span>{t("common.edit")}</span>
      </Button>
      {legal ? (
        <Button className="deck-performance-actions__play" icon={Icons.Swords} onClick={onPlay}>
          {t("common.play")}
        </Button>
      ) : null}
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <Button variant="ghost" className="deck-performance-actions__more" aria-label={menuLabel} title={menuLabel}>
            <Icons.MoreHorizontal size={21} />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="deck-performance-menu"
            aria-label={menuLabel}
            align="end"
            sideOffset={5}
            collisionPadding={10}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
              }
            }}
          >
            <DropdownMenu.Item onSelect={onView}>
              <Icons.Eye size={16} />
              {t("lobby.viewList")}
            </DropdownMenu.Item>
            {legal && !active ? (
              <DropdownMenu.Item onSelect={onSelect}>
                <Icons.Check size={16} />
                {t("deck.setActive")}
              </DropdownMenu.Item>
            ) : null}
            {legal && signedIn ? (
              <DropdownMenu.Item onSelect={onTest}>
                <Icons.Bot size={16} />
                {t("deckMatchup.open")}
              </DropdownMenu.Item>
            ) : null}
            {children}
            {onMoveToFolder ? (
              <DropdownMenu.Item onSelect={onMoveToFolder}>
                <Icons.Folder size={16} />
                {deck.folder ? t("deck.folderMove") : t("deck.folderAdd")}
              </DropdownMenu.Item>
            ) : null}
            <DropdownMenu.Item onSelect={onDuplicate}>
              <Icons.Copy size={16} />
              {t("deck.duplicate")}
            </DropdownMenu.Item>
            <DeckImageButton deck={deck} menuItem label={t("common.export")} />
            <DropdownMenu.Separator />
            <DropdownMenu.Item className="deck-performance-menu__delete" onSelect={onDelete}>
              <Icons.Trash size={16} />
              {t("deck.delete")}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
