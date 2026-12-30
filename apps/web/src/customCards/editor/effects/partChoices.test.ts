import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";
import { listScriptPlaces } from "@aegis/shared/customCards/script/listScriptPlaces";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { compiledEffects } from "@aegis/shared/effects/data";
import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { describe, expect, it, vi } from "vitest";
import { conditionParts } from "@/customCards/editor/effects/conditionParts";
import { costParts } from "@/customCards/editor/effects/costParts";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";
import { listCardsChanges } from "@/customCards/editor/effects/listCardsChanges";
import { listPartChoices } from "@/customCards/editor/effects/listPartChoices";
import { listPartRemovals } from "@/customCards/editor/effects/listPartRemovals";
import { zonePlaces } from "@/customCards/editor/effects/zonePlaces";

vi.setConfig({ testTimeout: 60_000 });

const messages = customScriptReadbackMessages;
const t = (key: string) => key;
const deleteAction: Action = {
  kind: "Delete",
  target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
};

function createScript(actions: Action[], trigger: EffectTrigger = "OnPlay"): CompiledCard {
  return { coverage: "full", residual: [], effects: [{ trigger, actions }] };
}

function openPlace({ script, kind, index = 0 }: { script: CompiledCard; kind: string; index?: number }) {
  const place = listScriptPlaces({ script, effectIndex: 0 }).filter((entry) => entry.kind === kind)[index];
  if (place === undefined) {
    throw new Error(`No place ${kind} ${index}`);
  }
  return {
    choices: listPartChoices({ script, effectIndex: 0, place, messages, t }),
    removals: listPartRemovals({ script, place, messages, t }),
  };
}

function choose({ script, kind, value }: { script: CompiledCard; kind: string; value: string }) {
  const choice = openPlace({ script, kind }).choices.find((entry) => entry.value === value);
  if (choice === undefined) {
    throw new Error(`No choice ${value}`);
  }
  return choice;
}

function getFirstEffect({ effects }: CompiledCard): CardEffect | undefined {
  return effects[0];
}

function getSortedJson(value: unknown): string {
  return JSON.stringify(value, (key, entry: unknown) => {
    if (["raw", "optional"].includes(key)) {
      return undefined;
    }
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      return entry;
    }
    return Object.fromEntries(Object.entries(entry).sort(([first], [second]) => first.localeCompare(second)));
  });
}

describe("parts an author can add to an effect", () => {
  it("takes every condition, cost, zone and filter value from official cards", () => {
    const found = new Set<string>();
    const zones = new Set<string>();
    function visit({ value, key, owner, field }: { value: unknown; key: string; owner: string; field: string }) {
      if (Array.isArray(value)) {
        value.forEach((entry: unknown) => visit({ value: entry, key, owner, field }));
      } else if (value !== null && typeof value === "object") {
        const node = value as Record<string, unknown>;
        if (key === "condition" || key === "cost") {
          found.add(`${key}:${getSortedJson(node)}`);
        }
        [node.zone].flat().forEach((zone) => zones.add(`${owner}.${field}:${String(zone)}`));
        const isOwner = typeof node.kind === "string";
        for (const [childKey, child] of Object.entries(node)) {
          [child].flat().forEach((entry) => found.add(`${childKey}:${getSortedJson(entry)}`));
          visit({
            value: child,
            key: childKey,
            owner: isOwner ? String(node.kind) : owner,
            field: isOwner ? childKey : field,
          });
        }
      }
    }
    Object.values(compiledEffects).forEach(({ effects }) =>
      visit({ value: effects, key: "effects", owner: "", field: "" }),
    );
    const missing = [
      ...conditionParts.map(({ condition }) => `condition:${getSortedJson(condition)}`),
      ...costParts.map(({ cost }) => `cost:${getSortedJson(cost)}`),
      ...listScriptPlaces({
        script: createScript([{ ...deleteAction, target: { filter: {}, count: 1 } }]),
        effectIndex: 0,
      })
        .filter(({ kind }) => kind === "cards")
        .flatMap((place) => listCardsChanges({ place }))
        .flatMap(({ changes }) => Object.entries(changes))
        .flatMap(([key, value]) => [value].flat().map((entry) => `${key}:${getSortedJson(entry)}`)),
    ].filter((part) => !found.has(part));
    const missingZones = zonePlaces.flatMap(({ zone, places }) =>
      places
        .map((place) => `${place.replace("GainCustomKeyword.", "GainKeyword.")}:${zone}`)
        .filter((entry) => !zones.has(entry)),
    );
    expect({ missing, missingZones }).toEqual({ missing: [], missingZones: [] });
  });

  it("offers only valid parts with a sentence, at every place of every action, and can take each one out", () => {
    const failures: string[] = [];
    for (const { value: kind, action } of listActionChoices({ messages, t })) {
      const script = createScript([action]);
      for (const place of listScriptPlaces({ script, effectIndex: 0 })) {
        const placeName = `${kind} ${place.node.path.join(".")}`;
        for (const { value, note, script: changed } of listPartChoices({
          script,
          effectIndex: 0,
          place,
          messages,
          t,
        })) {
          if (note === "" || !validateCustomScript(changed).isValid) {
            failures.push(`${placeName} ${value}`);
          }
        }
        if (listPartRemovals({ script, place, messages, t }).some(({ label }) => label === "")) {
          failures.push(`${placeName} has an unnamed part`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("narrows the chosen cards and shows the new sentence", () => {
    const script = createScript([deleteAction]);
    const { note, script: changed } = choose({ script, kind: "cards", value: "levelAtMost" });
    expect(note).toBe("1 of your opponent's Digimon with a level of at most 4");
    expect(openPlace({ script: changed, kind: "cards" }).choices.map(({ value }) => value)).not.toContain(
      "levelAtLeast",
    );
    const removal = openPlace({ script: changed, kind: "cards" }).removals.find(({ label }) => /level/.test(label));
    expect(removal?.label).toBe("A card with a level of at most 4");
    expect(removal?.script).toEqual(script);
  });

  it("adds a second card kind next to the first one and removes only that kind", () => {
    const script = createScript([deleteAction]);
    const { note, script: changed } = choose({ script, kind: "cards", value: "kind.Tamer" });
    expect(note).toBe("1 of your opponent's Digimon or Tamers");
    const removal = openPlace({ script: changed, kind: "cards" }).removals.find(({ value }) => value === "kind.1");
    expect(removal?.script).toEqual(script);
  });

  it("lets the player decline a cost and stops there, and removes the cost with that choice", () => {
    const script = createScript([deleteAction]);
    const { script: changed } = choose({ script, kind: "action", value: "trashHand" });
    expect(getFirstEffect(changed)?.actions[0]).toMatchObject({
      cost: { kind: "trash" },
      optional: true,
      abortOnDecline: true,
    });
    expect(
      openPlace({ script: changed, kind: "action" }).removals.find(({ value }) => value === "cost")?.script,
    ).toEqual(script);
    const wholeEffect = choose({ script, kind: "effect", value: "trashHand" }).script;
    expect(getFirstEffect(wholeEffect)).toMatchObject({ cost: { kind: "trash", optional: true } });
  });

  it("offers no cost, limit or choice for an effect that is always on", () => {
    const script = createScript([deleteAction], "YourTurn");
    const values = ["effect", "action"].flatMap((kind) =>
      openPlace({ script, kind }).choices.map(({ value }) => value),
    );
    expect(values).toContain("youHave");
    expect(values).not.toEqual(expect.arrayContaining(["trashHand"]));
    expect(values).not.toEqual(expect.arrayContaining(["optional"]));
    expect(values).not.toEqual(expect.arrayContaining(["frequency"]));
  });

  it("offers the result of an earlier action only from the second action on", () => {
    const script = createScript([deleteAction, deleteAction]);
    const [first, second] = [0, 1].map((index) =>
      openPlace({ script, kind: "action", index }).choices.map(({ value }) => value),
    );
    expect(first).not.toContain("earlierAction");
    expect(second).toContain("earlierAction");
  });
});
