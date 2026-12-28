import type { ReactNode } from "react";
import type {
  CustomScriptEffectReadback,
  ReadbackValueSegment,
} from "@aegis/shared/customCards/script/CustomScriptReadback";
import { getEffectDetails } from "@/customCards/editor/effects/getEffectDetails";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

export type EffectEditing = {
  onEditValue: (value: ReadbackValueSegment, token: HTMLElement) => void;
  onAddAction?: () => void;
  onChangeParts?: () => void;
  menu?: ReactNode;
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
        <b>
          <ReadbackSentence segments={trigger} messages={messages} onEditValue={onEditValue} />
        </b>
        {frequency ? <ReadbackSentence segments={frequency} messages={messages} onEditValue={onEditValue} /> : null}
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
            </li>
          ))}
        </ol>
      ) : null}
      {editing ? (
        <div className="cc-effect-tools">
          {editing.onAddAction ? (
            <Button className="cc-add-action" variant="ghost" size="sm" icon={Icons.Plus} onClick={editing.onAddAction}>
              {t("customCards.editor.action.add")}
            </Button>
          ) : null}
          {editing.onChangeParts ? (
            <Button variant="ghost" size="sm" icon={Icons.Pencil} onClick={editing.onChangeParts}>
              {t("customCards.editor.part.open")}
            </Button>
          ) : null}
          {editing.menu}
        </div>
      ) : null}
    </article>
  );
}
