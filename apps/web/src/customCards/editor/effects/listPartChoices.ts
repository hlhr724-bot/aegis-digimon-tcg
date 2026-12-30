import { changeCustomScriptPart } from "@aegis/shared/customCards/script/changeCustomScriptPart";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import type { ScriptPlace } from "@aegis/shared/customCards/script/listScriptPlaces";
import { listScriptPlaces } from "@aegis/shared/customCards/script/listScriptPlaces";
import { ScriptPlaceKind } from "@aegis/shared/customCards/script/ScriptPlaceKind";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getPartText } from "@/customCards/editor/effects/getPartText";
import { getPlaceNode } from "@/customCards/editor/effects/getPlaceNode";
import { listCardsChanges } from "@/customCards/editor/effects/listCardsChanges";
import { listEffectChanges } from "@/customCards/editor/effects/listEffectChanges";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import type { Translate } from "@/i18n/translationTypes";

type Params = {
  script: CompiledCard;
  rules?: CustomScriptRules;
  effectIndex: number;
  place: ScriptPlace;
  messages: ReadbackMessages;
  t: Translate;
};
type PartChoice = { value: string; label: string; note: string; script: CompiledCard };

export function listPartChoices({ script, rules, effectIndex, place, messages, t }: Params): PartChoice[] {
  const effect = script.effects[effectIndex];
  if (effect === undefined) {
    return [];
  }
  const keywordName = rules?.keywordNames?.[0];
  const changes =
    place.kind === ScriptPlaceKind.CARDS.value
      ? listCardsChanges({ place, keywordName })
      : listEffectChanges({ place, effect, keywordName });
  const placeKey = place.node.path.join(".");
  return changes.flatMap(({ value, labelKey, path, changes: partChanges, readKey }) => {
    const validation = changeCustomScriptPart({ script, path, changes: partChanges });
    if (!validation.isValid) {
      return [];
    }
    const changedPlace = listScriptPlaces({ script: validation.script, effectIndex }).find(
      ({ node }) => node.path.join(".") === placeKey,
    );
    const note = changedPlace && getPartText({ node: getPlaceNode(changedPlace), key: readKey, messages });
    return [{ value, label: t(labelKey), note: note ?? "", script: validation.script }];
  });
}
