import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { useEffect, useMemo, useRef, useState } from "react";
import { createExampleEffect } from "@/customCards/editor/effects/createExampleEffect";
import { createExampleRequirement } from "@/customCards/editor/effects/createExampleRequirement";
import { getRequirementKey } from "@/customCards/editor/effects/getRequirementKey";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";
import { rankActionChoices } from "@/customCards/editor/effects/rankActionChoices";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  sentence?: PrintedOnlyClause;
  rules?: CustomScriptRules;
  messages: ReadbackMessages;
  onAdd?: (example: Partial<CompiledCard>) => boolean;
};

export function ScriptJsonGuide({ sentence, rules, messages, onAdd }: Props) {
  const { t } = useTranslation();
  const summaryRef = useRef<HTMLElement>(null);
  const [startsOpen] = useState(sentence !== undefined);
  const [chosenKind, setChosenKind] = useState<string>();
  const [isRefused, setIsRefused] = useState(false);
  const choices = useMemo(() => {
    const { matches, others } = rankActionChoices({
      choices: listActionChoices({ messages, t, rules }),
      sentence: sentence?.text,
    });
    return [...matches, ...others];
  }, [messages, rules, sentence?.text, t]);
  const chosen = choices.find(({ value }) => value === chosenKind) ?? choices[0];
  const requirementKey = getRequirementKey(sentence?.text ?? "");
  const effect = chosen && createExampleEffect({ sentence, action: chosen.action });
  const example = requirementKey
    ? createExampleRequirement({ key: requirementKey, text: sentence?.text ?? "" })
    : effect && { effects: [effect] };

  useEffect(() => {
    if (startsOpen) {
      summaryRef.current?.focus();
    }
  }, [startsOpen]);

  function addExample() {
    const isAdded = example !== undefined && onAdd?.(example) === true;
    setIsRefused(!isAdded);
    if (isAdded) {
      summaryRef.current?.focus();
    }
  }

  return (
    <details className="cc-json-guide" open={startsOpen}>
      <summary ref={summaryRef}>
        {t("customCards.editor.json.guide.title")}
        <Icons.ChevronDown size={16} />
      </summary>
      <ol>
        {requirementKey ? (
          <li>{t("customCards.editor.json.guide.requirement", { key: requirementKey })}</li>
        ) : (
          <>
            <li>{t("customCards.editor.json.guide.effects")}</li>
            <li>{t("customCards.editor.json.guide.description")}</li>
            <li>{t("customCards.editor.json.guide.trigger")}</li>
          </>
        )}
        <li>
          {t("customCards.editor.json.guide.start", {
            options: t("customCards.editor.effects.options"),
            copy: t("customCards.editor.copy.title"),
          })}
        </li>
        <li>{t("customCards.editor.json.guide.check")}</li>
      </ol>
      {requirementKey ? null : (
        <label className="aegis-field">
          <span className="aegis-field__label">{t("customCards.editor.json.guide.example")}</span>
          <select
            className="aegis-field__control"
            value={chosen?.value}
            onChange={(event) => {
              setChosenKind(event.target.value);
              setIsRefused(false);
            }}
          >
            {choices.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <span className="aegis-field__message">{chosen?.note}</span>
        </label>
      )}
      <pre>{JSON.stringify(example, null, 2)}</pre>
      {onAdd ? (
        <Button variant="secondary" size="sm" icon={Icons.Plus} onClick={addExample}>
          {t("customCards.editor.json.guide.add")}
        </Button>
      ) : null}
      {isRefused ? <Alert tone="danger">{t("customCards.editor.effect.refused")}</Alert> : null}
    </details>
  );
}
