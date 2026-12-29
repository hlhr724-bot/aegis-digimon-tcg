import type { CustomScriptActionReadback } from "@aegis/shared/customCards/script/CustomScriptReadback";
import type { EffectEditing } from "@/customCards/editor/effects/EffectBlock";
import { getActionGroup } from "@/customCards/editor/effects/getActionGroup";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  actions: readonly CustomScriptActionReadback[];
  messages: ReadbackMessages;
  editing?: EffectEditing;
  nested?: boolean;
  isAlternative?: boolean;
};

export function EffectActions({ actions, messages, editing, nested = false, isAlternative = false }: Props) {
  const { t } = useTranslation();
  const canRemove = !nested || actions.length > 1 || isAlternative;
  return (
    <ol>
      {actions.map((action, index) => {
        const group = editing && getActionGroup({ action, nodes: editing.actionNodes });
        const listPath = action.path.slice(0, -1);
        const moveLabel = t("customCards.editor.action.moveUp", { number: index + 1 });
        const text = getReadbackText({ segments: action.segments, messages });
        const removeLabel = nested
          ? t("customCards.editor.part.removeNamed", { part: text })
          : t("customCards.editor.action.remove", { number: index + 1 });
        return (
          <li key={index}>
            <span className="cc-action-number">{index + 1}.</span>
            <div className="cc-action-copy">
              {(group?.heading ?? [action.segments]).map((segments, position) => (
                <ReadbackSentence
                  key={position}
                  segments={segments}
                  messages={messages}
                  onEditValue={editing?.onEditValue}
                />
              ))}
            </div>
            {editing ? (
              <span className="cc-action-tools">
                {index > 0 ? (
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={moveLabel}
                    title={moveLabel}
                    onClick={() => editing.onMoveActionUp({ listPath, index })}
                  >
                    <Icons.ArrowUp size={16} />
                  </IconButton>
                ) : null}
                {canRemove ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Icons.Trash}
                    className="cc-remove-action"
                    aria-label={group ? t("customCards.editor.action.removeGroup") : removeLabel}
                    title={t("customCards.editor.part.removeNamed", { part: text })}
                    onClick={() =>
                      editing.onRemoveAction({ listPath, index, removeList: isAlternative && actions.length === 1 })
                    }
                  >
                    {t(group ? "customCards.editor.action.removeGroup" : "customCards.editor.part.remove")}
                  </Button>
                ) : null}
              </span>
            ) : null}
            {editing && group
              ? group.lists.map((list) => (
                  <div className="cc-action-group" key={list.listPath.join(".")}>
                    {list.isAlternative ? <strong>{t("customCards.editor.action.otherwise")}</strong> : null}
                    <EffectActions
                      actions={list.actions}
                      messages={messages}
                      editing={editing}
                      nested
                      isAlternative={list.isAlternative}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Icons.Plus}
                      onClick={() => editing.onAddAction(list.listPath)}
                    >
                      {t("customCards.editor.action.addHere")}
                    </Button>
                  </div>
                ))
              : null}
          </li>
        );
      })}
    </ol>
  );
}
