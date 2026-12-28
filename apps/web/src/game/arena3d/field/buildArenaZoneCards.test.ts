import { describe, expect, it } from "vitest";
import { ArenaZone } from "@/game/arena3d/ArenaZone";
import { buildArenaCardUrls } from "@/game/arena3d/field/buildArenaCardUrls";
import { buildArenaZoneCards, type ArenaSideZones } from "@/game/arena3d/field/buildArenaZoneCards";
import { Side } from "@/game/side";

const VIEWER_BACK_URL = "/viewer-sleeve.png";
const VIEWER_EGG_BACK_URL = "/viewer-egg-sleeve.png";
const OPPONENT_BACK_URL = "/opponent-sleeve.png";
const OPPONENT_EGG_BACK_URL = "/opponent-egg-sleeve.png";

function sideZones(security: ArenaSideZones["security"]): ArenaSideZones {
  return { deckCount: 20, trash: [], eggCount: 4, securityCount: 6, security };
}

function buildZones(security?: ArenaSideZones["security"]) {
  return buildArenaZoneCards({
    viewer: sideZones(undefined),
    opponent: sideZones(security),
    backUrl: VIEWER_BACK_URL,
    eggBackUrl: VIEWER_EGG_BACK_URL,
    opponentBackUrl: OPPONENT_BACK_URL,
    opponentEggBackUrl: OPPONENT_EGG_BACK_URL,
  });
}

function opponentSecurity(security: ArenaSideZones["security"]) {
  return buildZones(security).get(`${Side.Opponent}:${ArenaZone.SECURITY.value}`);
}

describe("buildArenaZoneCards card backs", () => {
  it.each([
    { side: Side.Viewer, backUrl: VIEWER_BACK_URL, eggBackUrl: VIEWER_EGG_BACK_URL },
    { side: Side.Opponent, backUrl: OPPONENT_BACK_URL, eggBackUrl: OPPONENT_EGG_BACK_URL },
  ])("draws the $side piles with that side's sleeves", ({ side, backUrl, eggBackUrl }) => {
    const zones = buildZones();
    expect(zones.get(`${side}:${ArenaZone.DECK.value}`)?.topUrls).toEqual([backUrl]);
    expect(zones.get(`${side}:${ArenaZone.TRASH.value}`)?.layerUrls).toEqual([backUrl]);
    expect(zones.get(`${side}:${ArenaZone.SECURITY.value}`)?.topUrls).toEqual([backUrl]);
    expect(zones.get(`${side}:${ArenaZone.EGGS.value}`)?.topUrls).toEqual([eggBackUrl]);
  });
});

describe("buildArenaZoneCards security faces", () => {
  it("shows a face-up bottom security card in the 3D pile", () => {
    const hidden = { cardId: "", artId: "", faceUp: false };
    const zone = opponentSecurity([
      hidden,
      hidden,
      hidden,
      hidden,
      hidden,
      { cardId: "BT26-082", artId: "", faceUp: true },
    ]);

    expect(zone?.topUrls).toEqual([OPPONENT_BACK_URL]);
    expect(zone?.facesFromTop?.slice(0, 5)).toEqual([undefined, undefined, undefined, undefined, undefined]);
    expect(zone?.facesFromTop?.[5]?.urls).toEqual(
      buildArenaCardUrls({ cardId: "BT26-082", artId: "", faceUp: true, backUrl: OPPONENT_BACK_URL }),
    );
    expect(zone?.facesFromTop?.[5]?.tint).toBe("#ffffff");
  });

  it("keeps every tile face down when no security card is public", () => {
    const hidden = { cardId: "", artId: "", faceUp: false };

    expect(opponentSecurity([hidden, hidden])?.facesFromTop).toBeUndefined();
    expect(opponentSecurity(undefined)?.facesFromTop).toBeUndefined();
  });
});
