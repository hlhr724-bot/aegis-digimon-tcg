import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, settle, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const LEVEL_THREE = "BT1-010";
const LEVEL_FOUR = "BT14-012";
const APPMON = "BT21-009";
const payload = buildCustomPayload({
  cards: [
    {
      facts: {
        name: "Tidal Buddy",
        linkDp: 5000,
        linkRequirementText: "[Link] [Relay] trait: Cost 2",
        linkEffectText: "＜Blocker＞\n[When Linking] ＜Draw 1＞",
      },
      effects: [
        { trigger: "Static", isLinked: true, keywords: [{ keyword: "Blocker", raw: "＜Blocker＞" }], actions: [] },
        {
          trigger: "WhenLinking",
          isLinked: true,
          actions: [{ kind: "Draw", controller: "mine", amount: 1 }],
        },
      ],
    },
    { facts: { name: "Relay Host", types: ["Relay"] } },
    {
      facts: {
        name: "Tidal Plug",
        kind: CardKind.Option,
        level: undefined,
        dp: undefined,
        colors: [CardColor.Blue],
        linkDp: 1000,
        linkRequirementText: "[Link] Lv.4 or higher: Cost 1",
        linkEffectText: "＜Jamming＞",
      },
      effects: [
        { trigger: "Static", isLinked: true, keywords: [{ keyword: "Jamming", raw: "＜Jamming＞" }], actions: [] },
      ],
    },
    { facts: { name: "Plain Plug", linkDp: 3000, linkRequirementText: "[Link] [Appmon] trait: Cost 1" } },
    {
      facts: {
        name: "Wide Plug",
        linkDp: 2000,
        linkRequirementText: "[Link] [Relay]/[Harbor] trait or [Appmon] in text: Cost 1",
      },
    },
    { facts: { name: "Harbor Host", types: ["Harbor"] } },
    {
      facts: {
        name: "Guarded Plug",
        linkDp: 2000,
        linkRequirementText: "[Link] [Relay] trait: Cost 1",
        securityEffectText: "[Security] ＜Draw 1＞",
      },
      effects: [{ trigger: "Security", isSecurity: true, actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
    },
  ],
});
const [linkId, hostId, optionId, plainId, wideId, harborId, guardedId] = payload.cards.map(
  ({ definition }) => definition.cardId,
);
let release: () => void;

beforeEach(() => {
  ({ release } = loadCustomPayload(payload));
});

afterEach(() => release());

function setupLink({ host, link }: { host: string; link: string }) {
  const setup = setupEngine({
    0: { battleArea: [{ card: host, as: "host" }], hand: [{ card: link, as: "link" }], deck: ["BT1-009", "BT1-009"] },
    1: {},
  });
  setup.state.memory = 5;
  const attempt = () =>
    setup.engine.applyIntent(0, {
      type: "linkCard",
      instanceId: setup.inst("link").instanceId,
      targetPermanentId: setup.perm("host").permanentId,
    });
  return { setup, attempt, host: setup.perm("host"), player: setup.state.players[0]! };
}

describe("custom Link Digimon", () => {
  it("links for the printed cost and gives its host the link DP and the link effect", async () => {
    const { setup, attempt, host, player } = setupLink({ host: hostId!, link: linkId! });
    expect(observe(setup.engine).hasKeyword(host, "Blocker")).toBe(false);
    expect(attempt()).toEqual({ ok: true });
    await settle(() => host.linked.length === 1 && player.hand.length === 1);
    expect(host.linked.map(({ cardId }) => cardId)).toEqual([linkId]);
    expect(setup.state.memory).toBe(3);
    expect(host.currentDP).toBe(8000);
    expect(observe(setup.engine).hasKeyword(host, "Blocker")).toBe(true);
    expect(player.hand.map(({ cardId }) => cardId)).toEqual(["BT1-009"]);
    assertNoLoudGap(setup);
  });

  it("is refused by a Digimon that does not meet the link requirement", () => {
    const { setup, attempt, host, player } = setupLink({ host: LEVEL_THREE, link: linkId! });
    expect(attempt()).toEqual({ ok: false, reason: "link-requirement-unmet" });
    expect(host.linked).toHaveLength(0);
    expect(player.hand).toHaveLength(1);
    expect(setup.state.memory).toBe(5);
  });

  it("links to an official Digimon without a script when it has no link effect", async () => {
    const { setup, attempt, host } = setupLink({ host: APPMON, link: plainId! });
    expect(attempt()).toEqual({ ok: true });
    await settle(() => host.linked.length === 1);
    expect(host.currentDP).toBe(5000);
    expect(setup.state.memory).toBe(4);
  });

  it("keeps its link effect to itself while it is not linked", async () => {
    const setup = setupEngine({ 0: { battleArea: [{ card: linkId!, as: "field" }] }, 1: {} });
    await setup.ready();
    expect(observe(setup.engine).hasKeyword(setup.perm("field"), "Blocker")).toBe(false);
    expect(setup.perm("field").currentDP).toBe(3000);
  });
});

it("runs the security effect of a custom Link card when an attack checks it", async () => {
  const setup = setupEngine({
    0: { battleArea: [{ card: hostId!, as: "attacker" }] },
    1: { security: [guardedId!], deck: ["BT1-009", "BT1-009"] },
  });
  await setup.ready();
  const { permanentId: attackerPermanentId } = setup.perm("attacker");
  const defender = setup.state.players[1]!;
  expect(setup.engine.applyIntent(0, { type: "attack", attackerPermanentId, target: { kind: "player" } })).toEqual({
    ok: true,
  });
  await settle(() => defender.hand.length === 1);
  expect(defender.hand.map(({ cardId }) => cardId)).toEqual(["BT1-009"]);
  expect(defender.security).toHaveLength(0);
});

describe("custom Link Option", () => {
  it("links from the hand to a Digimon of the required level", async () => {
    const { setup, attempt, host } = setupLink({ host: LEVEL_FOUR, link: optionId! });
    const printedDp = host.currentDP;
    expect(attempt()).toEqual({ ok: true });
    await settle(() => host.linked.length === 1);
    expect(host.linked.map(({ cardId }) => cardId)).toEqual([optionId]);
    expect(host.currentDP).toBe(printedDp + 1000);
    expect(observe(setup.engine).hasKeyword(host, "Jamming")).toBe(true);
    expect(setup.state.memory).toBe(4);
  });

  it("is refused by a Digimon below the required level", () => {
    const { attempt } = setupLink({ host: LEVEL_THREE, link: optionId! });
    expect(attempt()).toEqual({ ok: false, reason: "link-requirement-unmet" });
  });
});

describe("custom Link card with several accepted hosts", () => {
  it.each([
    ["the first trait", () => hostId!],
    ["the second trait", () => harborId!],
    ["the word in its text", () => APPMON],
  ])("links to a Digimon with %s", async (_, getHost) => {
    const { attempt, host } = setupLink({ host: getHost(), link: wideId! });
    expect(attempt()).toEqual({ ok: true });
    await settle(() => host.linked.length === 1);
    expect(host.linked.map(({ cardId }) => cardId)).toEqual([wideId]);
  });

  it("is refused by a Digimon that meets none of them", () => {
    const { attempt } = setupLink({ host: LEVEL_THREE, link: wideId! });
    expect(attempt()).toEqual({ ok: false, reason: "link-requirement-unmet" });
  });
});
