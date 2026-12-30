import { useEffect, useMemo, useRef, useState } from "react";
import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import { setCustomScriptValue } from "@aegis/shared/customCards/script/setCustomScriptValue";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { Stepper } from "@/customCards/editor/details/Stepper";
import { ChoiceList } from "@/customCards/editor/effects/ChoiceList";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import { getValueLabel } from "@/customCards/editor/effects/getValueLabel";
import { getValueName } from "@/customCards/editor/effects/getValueName";
import { listTriggerChoices } from "@/customCards/editor/effects/listTriggerChoices";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { ValuePopover } from "@/customCards/editor/effects/ValuePopover";
import { Button, Field } from "@/design/primitives";
import { useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  script: CompiledCard;
  rules?: CustomScriptRules;
  segment: ReadbackValueSegment;
  anchor: HTMLElement;
  messages: ReadbackMessages;
  onChoose: (value: string | number | boolean) => void;
  onClose: () => void;
};

const DP_STEP = 1_000;
const SET_KEYWORD_FIELDS: ReadonlySet<string> = new Set(["customKeyword", "customKeywords", "excludeCustomKeywords"]);

export function ValueDialog({ script, rules, segment, anchor, messages, onChoose, onClose }: Props) {
  const { t, locale } = useTranslation();
  const isWide = useMediaQuery("(width >= 960px)");
  const { allowed, path, value } = segment;
  const { number: range, text: typed } = allowed;
  const [amount, setAmount] = useState(typeof value === "number" ? value : (range?.min ?? 0));
  const [text, setText] = useState(typeof value === "string" ? value : "");
  const setNames = useMemo(() => {
    const field = path.filter((part) => typeof part === "string").at(-1) ?? "";
    if (field === "customTokens") {
      return rules?.tokenNames;
    }
    return SET_KEYWORD_FIELDS.has(field) ? rules?.keywordNames : undefined;
  }, [path, rules]);
  const choices = useMemo(
    () =>
      (path.at(-1) === "trigger"
        ? listTriggerChoices({ messages, rules }).map((trigger) => ({ choice: trigger.value, note: trigger.note }))
        : [...(setNames ?? allowed.values ?? []), ...(allowed.booleans ?? [])].map((choice) => ({
            choice,
            note: undefined,
          }))
      )
        .filter(({ choice }) => choice === value || setCustomScriptValue({ script, path, value: choice }).isValid)
        .map(({ choice, note }) => ({
          choice,
          note,
          value: String(choice),
          label: getValueLabel({ segment, value: choice, messages }),
        })),
    [allowed, messages, path, rules, script, segment, setNames, value],
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const input = formRef.current?.querySelector("input");
      input?.focus();
      input?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const isDpAmount = Math.abs(amount) >= DP_STEP && amount % DP_STEP === 0;
  const formatNumber = (number: number) => number.toLocaleString(locale);
  const canType = typed !== undefined && !setNames?.length;
  const typedValue = text.trim();

  const title = t(getValueName({ script, path }));
  const eyebrow = t("customCards.editor.value.now", { value: getReadbackText({ segments: [segment], messages }) });
  const form = (
    <>
      {range ? (
        <form
          ref={formRef}
          className="cc-value-form"
          onSubmit={(event) => {
            event.preventDefault();
            onChoose(amount);
          }}
        >
          <Stepper
            label={title}
            value={amount}
            min={range.min}
            max={range.max}
            step={isDpAmount ? DP_STEP : 1}
            onChange={setAmount}
          />
          <small>
            {t("customCards.editor.value.range", { min: formatNumber(range.min), max: formatNumber(range.max) })}
          </small>
          <Button type="submit">{t("customCards.editor.value.use")}</Button>
        </form>
      ) : null}
      {canType ? (
        <form
          ref={range ? undefined : formRef}
          className="cc-value-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (typedValue !== "") {
              onChoose(typedValue);
            }
          }}
        >
          <Field
            label={title}
            value={text}
            maxLength={typed.maxLength}
            autoComplete="off"
            onChange={(event) => setText(event.target.value)}
          />
          <Button type="submit" disabled={typedValue === ""}>
            {t("customCards.editor.value.use")}
          </Button>
        </form>
      ) : null}
      {choices.length > 0 ? (
        <ChoiceList
          label={t("customCards.editor.value.choices")}
          choices={choices}
          selected={String(value)}
          onChoose={(chosen) => {
            const match = choices.find((choice) => choice.value === chosen);
            if (match) {
              onChoose(match.choice);
            }
          }}
        />
      ) : null}
    </>
  );
  return isWide ? (
    <ValuePopover anchor={anchor} title={title} eyebrow={eyebrow} onClose={onClose}>
      {form}
    </ValuePopover>
  ) : (
    <SheetDialog size="small" title={title} eyebrow={eyebrow} onClose={onClose}>
      {form}
    </SheetDialog>
  );
}
