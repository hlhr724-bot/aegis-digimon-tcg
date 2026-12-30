import { describe, expect, it } from "vitest";
import type { DecisionRequest } from "@aegis/shared/protocol/events";
import { buildTriggerKey } from "@aegis/shared/protocol/triggerKey";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { PlayerState, SecurityCardView } from "@aegis/shared/schema/PlayerState";
import { translator } from "@/i18n/translator";
import { getFieldCopyLabels } from "@/game/screen/model/getFieldCopyLabels";
import { triggerDetailsFor } from "@/game/screen/model/triggerDetails";

function card(instanceId: string, cardId = "BT1-001"): CardInstance {
  const instance = new CardInstance();
  instance.instanceId = instanceId;
  instance.cardId = cardId;
  return instance;
}

function permanent(
  permanentId: string,
  topInstanceId: string,
  stackInstanceIds: readonly string[] = [],
  topCardId = "BT1-001",
): Permanent {
  const unit = new Permanent();
  unit.permanentId = permanentId;
  unit.topCard = card(topInstanceId, topCardId);
  unit.stack.push(...stackInstanceIds.map((instanceId) => card(instanceId)));
  return unit;
}

function orderTriggers(instanceIds: readonly string[]): DecisionRequest {
  return {
    decisionId: "order",
    seat: 0,
    kind: "orderTriggers",
    promptText: "Choose the order.",
    options: {
      triggerKeys: instanceIds.map((instanceId) => buildTriggerKey(instanceId, "BT1-001/0")),
      triggerCardIds: instanceIds.map(() => "BT1-001"),
    },
  };
}

function players() {
  const viewer = new PlayerState();
  viewer.battleArea.push(
    permanent("perm-1", "field-a"),
    permanent("perm-2", "field-b", ["inherited-b"], "BT1-084"),
    permanent("perm-4", "field-c", ["inherited-c"], "BT1-084"),
  );
  viewer.breeding = permanent("perm-egg", "breeding-top");
  viewer.trash.push(card("trash-card"));
  viewer.delayZone.push(card("delay-card"));
  viewer.security.push(card("security-card"));
  const opponent = new PlayerState();
  opponent.battleArea.push(permanent("perm-3", "opponent-field"));
  const faceUp = new SecurityCardView();
  faceUp.instanceId = "opponent-security";
  faceUp.faceUp = true;
  opponent.securityView.push(faceUp);
  return { viewer, opponent };
}

function details(instanceIds: readonly string[], handInstanceIds: readonly string[] = [], showFieldReferences = false) {
  const { viewer, opponent } = players();
  return triggerDetailsFor({
    decision: orderTriggers(instanceIds),
    viewer,
    opponent,
    handInstanceIds,
    fieldCopyLabels: getFieldCopyLabels({ viewer, opponent }),
    t: translator("en"),
    showFieldReferences,
  });
}

function sourceLabels(instanceIds: readonly string[], handInstanceIds: readonly string[] = []) {
  return details(instanceIds, handInstanceIds).map((detail) => detail.sourceLabel);
}

describe("trigger chooser source labels", () => {
  it("labels a field source without a slot number when its Digimon is the only copy", () => {
    expect(sourceLabels(["field-a", "opponent-field"])).toEqual(["Field", "Field"]);
  });

  it("names the Digimon that carries an inherited effect", () => {
    expect(sourceLabels(["inherited-b", "inherited-c"])).toEqual([
      "Inherited by Omnimon #1",
      "Inherited by Omnimon #2",
    ]);
    expect(details(["inherited-b", "field-a"]).map((detail) => detail.hostCardId)).toEqual(["BT1-084", undefined]);
  });

  it("numbers field copies of one Digimon from one, as the board does", () => {
    const { viewer, opponent } = players();
    expect(sourceLabels(["field-b", "field-c"])).toEqual(["Field #1", "Field #2"]);
    const labels = getFieldCopyLabels({ viewer, opponent });
    expect(["perm-2", "perm-4"].map((permanentId) => labels.get(permanentId))).toEqual(["#1", "#2"]);
  });

  it("numbers field copies in the order the player arranged them", () => {
    const { viewer, opponent } = players();
    const labels = getFieldCopyLabels({ viewer, opponent, fieldOrder: ["perm-4", "perm-2"] });
    expect(["perm-2", "perm-4"].map((permanentId) => labels.get(permanentId))).toEqual(["#2", "#1"]);
  });

  it("keeps numbering across both sides so a mirror match never repeats a number", () => {
    const { viewer, opponent } = players();
    opponent.battleArea.push(permanent("perm-5", "opponent-omnimon", [], "BT1-084"));
    expect(getFieldCopyLabels({ viewer, opponent }).get("perm-5")).toBe("#3");
  });

  it("names field copies by the reference the board prints when references are shown", () => {
    const shown = details(["field-b", "inherited-c", "field-a", "trash-card"], [], true);
    expect(shown.map((detail) => detail.sourceLabel)).toEqual([
      "Field #2",
      "Inherited by Omnimon #4",
      "Field",
      "Trash",
    ]);
    expect(shown.map((detail) => detail.fieldReference)).toEqual(["#2", "#4", "#1", undefined]);
  });

  it("carries a field reference only for duplicated Digimon while the board hides references", () => {
    expect(details(["field-b", "field-c", "field-a"]).map((detail) => detail.fieldReference)).toEqual([
      "#1",
      "#2",
      undefined,
    ]);
  });

  it("names the exact hand copy by its position in the displayed hand", () => {
    expect(sourceLabels(["copy-3", "copy-1"], ["copy-1", "other", "copy-3"])).toEqual(["Hand:3", "Hand:1"]);
  });

  it("labels trash, breeding, delay, and security sources", () => {
    expect(sourceLabels(["trash-card", "breeding-top", "delay-card", "security-card", "opponent-security"])).toEqual([
      "Trash",
      "Breeding",
      "Delay",
      "Security",
      "Security",
    ]);
  });

  it("names the Digimon that triggered each entry of identical source cards", () => {
    const { viewer, opponent } = players();
    const decision = orderTriggers(["delay-card", "trash-card", "field-a", "security-card"]);
    const subjects = triggerDetailsFor({
      decision: {
        ...decision,
        options: { ...decision.options, triggerSubjectPermanentIds: ["perm-1", "perm-4", "", "perm-gone"] },
      },
      viewer,
      opponent,
      handInstanceIds: [],
      fieldCopyLabels: getFieldCopyLabels({ viewer, opponent }),
      t: translator("en"),
    });
    expect(subjects.map((detail) => detail.subjectLabel)).toEqual([
      "Triggering card: Yokomon #1",
      "Triggering card: Omnimon #2",
      undefined,
      undefined,
    ]);
    expect(subjects.map((detail) => detail.subjectCardId)).toEqual(["BT1-001", "BT1-084", undefined, undefined]);
    expect(subjects.map((detail) => detail.subjectFieldReference)).toEqual(["#1", "#2", undefined, undefined]);
  });

  it("leaves a source it cannot place unlabelled", () => {
    expect(sourceLabels(["unknown-card"])).toEqual([undefined]);
  });

  it("labels a stack card whose effect the Digimon gained as a field source, not as inherited", () => {
    const { viewer, opponent } = players();
    const decision = orderTriggers(["inherited-b", "inherited-c"]);
    const labels = triggerDetailsFor({
      decision: { ...decision, options: { ...decision.options, triggerIsInherited: [false, true] } },
      viewer,
      opponent,
      handInstanceIds: [],
      fieldCopyLabels: getFieldCopyLabels({ viewer, opponent }),
      t: translator("en"),
    }).map((detail) => detail.sourceLabel);
    expect(labels[0]).toBe("Field #1");
    expect(labels[1]).toContain("Inherited");
  });
});

describe("trigger chooser granted effects", () => {
  it("labels an effect another card granted to a field Digimon as granted, not as its own field effect", () => {
    const { viewer, opponent } = players();
    const [detail] = triggerDetailsFor({
      decision: {
        ...orderTriggers(["field-a"]),
        options: {
          triggerKeys: [buildTriggerKey("field-a", "granted/[When Attacking] Lose 4 memory/12/grant/1")],
          triggerCardIds: ["BT1-001"],
          triggerDescriptions: ["[Granted] [When Attacking] Lose 4 memory"],
          triggerIsInherited: [false],
        },
      },
      viewer,
      opponent,
      handInstanceIds: [],
      fieldCopyLabels: getFieldCopyLabels({ viewer, opponent }),
      t: translator("en"),
    });

    expect(detail?.sourceLabel).toBe("Granted effect");
  });
});
