import type {
  CustomScriptEffectReadback,
  ReadbackValueSegment,
} from "@aegis/shared/customCards/script/CustomScriptReadback";
import { getEffectDetails } from "@/customCards/editor/effects/getEffectDetails";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

export type EffectEditing = {
  onEditValue: (value: ReadbackValueSegment, token: HTMLElement) => void;
  onToggleLimit: (hasLimit: boolean) => void;
  onAddAction: () => void;
  onMoveAction: (indexes: { fromIndex: number; toIndex: number }) => void;
  onRemoveAction: (index: number) => void;
  onRemoveEffect: () => void;
};

type Props = {
  effect: CustomScriptEffectReadback;
  number: number;
  messages: ReadbackMessages;
  editing?: EffectEditing;
};

export function EffectBlock({ effect, number, messages, editing }: Props) {
  const { t } = useTranslation();
  const { trigger, frequency, optional, condition, cost, actions } = effect;
  const conditions = [optional, condition, cost].filter((segments) => segments !== undefined);
  const effectDetails = getEffectDetails(effect);
  const hasKeywords = effectDetails.length > 0;
  const onEditValue = editing?.onEditValue;
  return (
    <article className="cc-effect-block" aria-label={t("customCards.editor.effect.label", { number })}>
      <header>
        <div>
          <b>
            <ReadbackSentence segments={trigger} messages={messages} onEditValue={onEditValue} />
          </b>
          {frequency ? (
            <span className="cc-effect-limit">
              <ReadbackSentence segments={frequency} messages={messages} onEditValue={onEditValue} />
              {editing ? (
                <button
                  type="button"
                  aria-label={t("customCards.editor.effect.removeLimit")}
                  onClick={() => editing.onToggleLimit(false)}
                >
                  <Icons.X size={14} />
                </button>
              ) : null}
            </span>
          ) : null}
          {editing && !frequency ? (
            <button type="button" className="cc-text-action" onClick={() => editing.onToggleLimit(true)}>
              {t("customCards.editor.effect.addLimit")}
            </button>
          ) : null}
        </div>
        {editing ? (
          <IconButton
            variant="ghost"
            size="sm"
            label={t("customCards.editor.effect.remove", { number })}
            onClick={editing.onRemoveEffect}
          >
            <Icons.Trash size={16} />
          </IconButton>
        ) : null}
      </header>
      {[...conditions, ...effectDetails].map((segments, index) => (
        <p key={index}>
          <ReadbackSentence segments={segments} messages={messages} onEditValue={onEditValue} />
        </p>
      ))}
      {actions.length === 0 && !hasKeywords ? (
        <p className="cc-section-empty">{t("customCards.editor.effect.noActions")}</p>
      ) : null}
      {actions.length > 0 ? (
        <ol>
          {actions.map((action, index) => (
            <li key={index}>
              <span className="cc-action-number">{index + 1}.</span>
              <ReadbackSentence segments={action.segments} messages={messages} onEditValue={onEditValue} />
              {editing ? (
                <span className="cc-action-tools">
                  {index > 0 ? (
                    <button
                      type="button"
                      aria-label={t("customCards.editor.action.moveUp", { number: index + 1 })}
                      onClick={() => editing.onMoveAction({ fromIndex: index, toIndex: index - 1 })}
                    >
                      <Icons.ArrowUp size={16} />
                    </button>
                  ) : null}
                  {index < actions.length - 1 ? (
                    <button
                      type="button"
                      aria-label={t("customCards.editor.action.moveDown", { number: index + 1 })}
                      onClick={() => editing.onMoveAction({ fromIndex: index, toIndex: index + 1 })}
                    >
                      <Icons.ArrowDown size={16} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={t("customCards.editor.action.remove", { number: index + 1 })}
                    onClick={() => editing.onRemoveAction(index)}
                  >
                    <Icons.X size={16} />
                  </button>
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      {editing ? (
        <Button className="cc-add-action" variant="ghost" size="sm" icon={Icons.Plus} onClick={editing.onAddAction}>
          {t("customCards.editor.action.add")}
        </Button>
      ) : null}
    </article>
  );
}
