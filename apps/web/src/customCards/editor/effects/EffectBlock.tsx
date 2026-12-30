import type { ScriptNode } from "@aegis/shared/customCards/script/checkScriptGrammar";
import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import { EffectActions } from "@/customCards/editor/effects/EffectActions";
import type {
  CustomScriptEffectReadback,
  ReadbackValueSegment,
} from "@aegis/shared/customCards/script/CustomScriptReadback";
import { getEffectDetails } from "@/customCards/editor/effects/getEffectDetails";
import { getPartSegments } from "@/customCards/editor/effects/getPartSegments";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { ReadbackSentence } from "@/customCards/editor/effects/ReadbackSentence";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

const PART_KEYS = ["frequency", "optional", "condition", "cost"] as const;

type ActionPosition = { listPath: CustomScriptPath; index: number };

export type EffectEditing = {
  actionNodes: readonly ScriptNode[];
  onEditValue: (value: ReadbackValueSegment, token: HTMLElement) => void;
  onAddAction: (listPath: CustomScriptPath) => void;
  onChangeParts: () => void;
  onAddLimit: () => void;
  onRemovePart: (key: (typeof PART_KEYS)[number]) => void;
  onMoveActionUp: (position: ActionPosition) => void;
  onRemoveAction: (position: ActionPosition & { removeList: boolean }) => void;
  onRemoveEffect: () => void;
};

type Props = {
  effect: CustomScriptEffectReadback;
  number: number;
  isFaceUpSecurity?: boolean;
  messages: ReadbackMessages;
  editing?: EffectEditing;
};

export function EffectBlock({ effect, number, isFaceUpSecurity = false, messages, editing }: Props) {
  const { t } = useTranslation();
  const { trigger, frequency, actions } = effect;
  const effectDetails = getEffectDetails(effect);
  const hasKeywords = effectDetails.length > 0;
  const onEditValue = editing?.onEditValue;
  return (
    <article className="cc-effect-block" aria-label={t("customCards.editor.effect.label", { number })}>
      <header>
        <b>
          <ReadbackSentence segments={trigger} messages={messages} onEditValue={onEditValue} />
        </b>
        {editing ? (
          <Button
            className="cc-remove-effect"
            variant="ghost"
            size="sm"
            icon={Icons.Trash}
            onClick={editing.onRemoveEffect}
          >
            {t("customCards.editor.effect.remove", { number })}
          </Button>
        ) : null}
      </header>
      {isFaceUpSecurity ? <p>{t("customCards.editor.effect.faceUpSecurity")}</p> : null}
      {PART_KEYS.map((key) => {
        const value = effect[key];
        if (!value) {
          return null;
        }
        const segments = getPartSegments({ key, segments: value });
        const removeLabel =
          key === "frequency"
            ? t("customCards.editor.effect.removeLimit")
            : t("customCards.editor.part.removeNamed", { part: getReadbackText({ segments, messages }) });
        return (
          <p className="cc-effect-part" key={key}>
            <ReadbackSentence segments={segments} messages={messages} onEditValue={onEditValue} />
            {editing ? (
              <IconButton
                variant="ghost"
                size="sm"
                className="cc-remove-part"
                label={removeLabel}
                title={removeLabel}
                onClick={() => editing.onRemovePart(key)}
              >
                <Icons.X size={16} />
              </IconButton>
            ) : null}
          </p>
        );
      })}
      {effectDetails.map((segments, index) => (
        <p key={index}>
          <ReadbackSentence segments={segments} messages={messages} onEditValue={onEditValue} />
        </p>
      ))}
      {actions.length === 0 && !hasKeywords ? (
        <p className="cc-section-empty">{t("customCards.editor.effect.noActions")}</p>
      ) : null}
      {actions.length > 0 ? <EffectActions actions={actions} messages={messages} editing={editing} /> : null}
      {editing ? (
        <div className="cc-effect-tools">
          <Button
            className="cc-add-action"
            variant="ghost"
            size="sm"
            icon={Icons.Plus}
            onClick={() => editing.onAddAction([...effect.path, "actions"])}
          >
            {t("customCards.editor.action.add")}
          </Button>
          {!frequency ? (
            <Button variant="ghost" size="sm" icon={Icons.Plus} onClick={editing.onAddLimit}>
              {t("customCards.editor.effect.addLimit")}
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" icon={Icons.Pencil} onClick={editing.onChangeParts}>
            {t("customCards.editor.part.open")}
          </Button>
        </div>
      ) : null}
    </article>
  );
}
