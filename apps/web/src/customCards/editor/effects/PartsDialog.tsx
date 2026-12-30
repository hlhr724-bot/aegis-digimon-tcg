import { useEffect, useMemo, useRef, useState } from "react";
import { listScriptPlaces } from "@aegis/shared/customCards/script/listScriptPlaces";
import type { ScriptPlace } from "@aegis/shared/customCards/script/listScriptPlaces";
import { ScriptPlaceKind } from "@aegis/shared/customCards/script/ScriptPlaceKind";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { ChoiceList } from "@/customCards/editor/effects/ChoiceList";
import { getPartText } from "@/customCards/editor/effects/getPartText";
import { getPlaceNode } from "@/customCards/editor/effects/getPlaceNode";
import { listPartChoices } from "@/customCards/editor/effects/listPartChoices";
import { listPartRemovals } from "@/customCards/editor/effects/listPartRemovals";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  script: CompiledCard;
  rules?: CustomScriptRules;
  effectIndex: number;
  messages: ReadbackMessages;
  onChange: (script: CompiledCard) => void;
  onClose: () => void;
};

const PLACE_LABELS: Record<ScriptPlaceKind, TranslationKey> = {
  [ScriptPlaceKind.EFFECT.value]: "customCards.editor.part.wholeEffect",
  [ScriptPlaceKind.ACTION.value]: "customCards.editor.part.action",
  [ScriptPlaceKind.CARDS.value]: "customCards.editor.part.cards",
};

function getPlaceKey({ node }: ScriptPlace): string {
  return node.path.join(".");
}

export function PartsDialog({ script, rules, effectIndex, messages, onChange, onClose }: Props) {
  const { t } = useTranslation();
  const placeRef = useRef<HTMLDivElement>(null);
  const [placeKey, setPlaceKey] = useState<string>();
  const places = useMemo(() => listScriptPlaces({ script, effectIndex }), [script, effectIndex]);
  const place = places.length === 1 ? places[0] : places.find((entry) => getPlaceKey(entry) === placeKey);
  const choices = useMemo(
    () => (place ? listPartChoices({ script, rules, effectIndex, place, messages, t }) : []),
    [script, rules, effectIndex, place, messages, t],
  );
  const removals = useMemo(
    () => (place ? listPartRemovals({ script, place, messages, t }) : []),
    [script, place, messages, t],
  );
  const hasMoved = useRef(false);
  useEffect(() => {
    if (hasMoved.current) {
      placeRef.current?.focus();
    }
  }, [placeKey]);

  function openPlace(key?: string) {
    hasMoved.current = true;
    setPlaceKey(key);
  }

  function getPlaceText(entry: ScriptPlace): string {
    const isEffect = entry.kind === ScriptPlaceKind.EFFECT.value;
    return getPartText({ node: getPlaceNode(entry), key: isEffect ? "trigger" : undefined, messages });
  }

  return (
    <SheetDialog
      title={place ? t(PLACE_LABELS[place.kind]) : t("customCards.editor.part.title")}
      eyebrow={place && getPlaceText(place)}
      onClose={onClose}
    >
      <div
        ref={placeRef}
        className="cc-parts"
        role="group"
        aria-label={t(place ? PLACE_LABELS[place.kind] : "customCards.editor.part.title")}
        tabIndex={-1}
      >
        {place === undefined ? (
          <>
            <p>{t("customCards.editor.part.placeHelp")}</p>
            <ChoiceList
              label={t("customCards.editor.part.title")}
              choices={places.map((entry) => ({
                value: getPlaceKey(entry),
                label: t(PLACE_LABELS[entry.kind]),
                note: getPlaceText(entry),
              }))}
              onChoose={openPlace}
            />
          </>
        ) : (
          <>
            {places.length > 1 ? (
              <Button variant="ghost" size="sm" icon={Icons.ArrowLeft} onClick={() => openPlace()}>
                {t("customCards.editor.part.back")}
              </Button>
            ) : null}
            {removals.length > 0 ? (
              <section>
                <h3>{t("customCards.editor.part.current")}</h3>
                <ul aria-label={t("customCards.editor.part.current")}>
                  {removals.map(({ value, label, script: changed }) => (
                    <li key={value}>
                      <span>{label}</span>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Icons.Trash}
                        aria-label={t("customCards.editor.part.removeNamed", { part: label })}
                        onClick={() => onChange(changed)}
                      >
                        {t("customCards.editor.part.remove")}
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {choices.length > 0 ? (
              <section>
                <h3>{t("customCards.editor.part.add")}</h3>
                <ChoiceList
                  label={t("customCards.editor.part.add")}
                  choices={choices}
                  onChoose={(chosen) => {
                    const choice = choices.find(({ value }) => value === chosen);
                    if (choice) {
                      onChange(choice.script);
                    }
                  }}
                />
              </section>
            ) : null}
          </>
        )}
      </div>
    </SheetDialog>
  );
}
