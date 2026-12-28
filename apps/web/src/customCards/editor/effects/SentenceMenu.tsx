import { useRef } from "react";
import { DropdownMenu } from "radix-ui";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type MenuAction = { label: string; isRemoval?: boolean; onSelect: () => void };
export type SentenceMenuGroup = { label?: string; actions: readonly MenuAction[] };

type Props = { sentence: string; groups: readonly SentenceMenuGroup[] };

export function SentenceMenu({ sentence, groups }: Props) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const chosenRef = useRef<() => void>(undefined);
  const label = t("customCards.editor.clause.moreNamed", { sentence });
  return (
    <DropdownMenu.Root
      modal={false}
      onOpenChange={(isOpen) => {
        if (isOpen) {
          chosenRef.current = undefined;
        }
      }}
    >
      <DropdownMenu.Trigger ref={triggerRef} asChild>
        <Button className="cc-sentence-more" variant="ghost" size="sm" icon={Icons.MoreHorizontal} aria-label={label}>
          {t("customCards.editor.clause.more")}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="cc-sentence-menu"
          aria-label={label}
          align="start"
          sideOffset={4}
          collisionPadding={12}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus({ preventScroll: true });
            chosenRef.current?.();
          }}
        >
          {groups.map(({ label: groupLabel, actions }, groupIndex) => (
            <DropdownMenu.Group key={groupIndex} aria-label={groupLabel}>
              {groupLabel ? <DropdownMenu.Label>{groupLabel}</DropdownMenu.Label> : null}
              {actions.map(({ label: actionLabel, isRemoval, onSelect }) => (
                <DropdownMenu.Item
                  key={actionLabel}
                  data-removal={isRemoval || undefined}
                  onSelect={() => {
                    chosenRef.current = onSelect;
                  }}
                >
                  {actionLabel}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Group>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
