// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setCardSleeveId, setEggSleeveId } from "@/design/sleeve";
import { ArenaEnvironment } from "@/game/arena3d/ArenaEnvironment";
import { ArenaZone } from "@/game/arena3d/ArenaZone";
import type { ArenaFieldCard, ArenaZoneCard } from "@/game/arena3d/field/ArenaFieldCard";
import { Arena3dLayer } from "@/game/arena3d/field/Arena3dLayer";
import type { ArenaSideZones } from "@/game/arena3d/field/buildArenaZoneCards";
import { createArenaFieldStore } from "@/game/arena3d/field/createArenaFieldStore";
import { Side } from "@/game/side";
import { I18nProvider } from "@/i18n/I18nProvider";

type SceneProps = {
  cards: ReadonlyMap<string, ArenaFieldCard>;
  zones: ReadonlyMap<string, ArenaZoneCard>;
};

const scene = vi.hoisted(() => ({ props: undefined as unknown }));

vi.mock("@/game/arena3d/isWebGlAvailable", () => ({ isWebGlAvailable: () => true }));
vi.mock("@/game/arena3d/field/Arena3dScene", () => ({
  Arena3dScene: (props: unknown) => {
    scene.props = props;
    return null;
  },
}));

const SELECTED_SLEEVE = "/sleeves/omnimon.webp";
const SELECTED_EGG_SLEEVE = "/sleeves/alphamon.webp";
const DEFAULT_SLEEVE = "/sleeves/digimon-standard.webp";
const DEFAULT_EGG_SLEEVE = "/sleeves/digimon-egg.webp";
const EMPTY_ZONES: ArenaSideZones = { deckCount: 20, trash: [], eggCount: 4, securityCount: 5 };

beforeEach(() => {
  localStorage.clear();
  scene.props = undefined;
  setCardSleeveId("omnimon");
  setEggSleeveId("alphamon");
});
afterEach(cleanup);

function buildFaceDownPermanent(permanentId: string): Permanent {
  return Object.assign(new Permanent(), {
    permanentId,
    topCard: Object.assign(new CardInstance(), { instanceId: `${permanentId}-top`, faceUp: false }),
  });
}

async function renderScene(): Promise<SceneProps> {
  render(
    <I18nProvider>
      <Arena3dLayer
        board={{ current: null }}
        store={createArenaFieldStore()}
        paletteKey={undefined}
        artSrc={undefined}
        environment={ArenaEnvironment.GRID.value}
        viewerSeat={0}
        displayedTurnSeat={0}
        memory={0}
        memoryMarkerColor="#2563eb"
        memoryPrediction={undefined}
        permanents={{ current: {} }}
        attackAnnouncement={null}
        turnTransition={null}
        combatImpactIds={new Set()}
        permanentBursts={new Map()}
        deleteBursts={[]}
        securityHitSeat={null}
        finale={null}
        finaleTone={undefined}
        fieldClash={null}
        viewerBattleArea={[buildFaceDownPermanent("viewer-field")]}
        opponentBattleArea={[buildFaceDownPermanent("opponent-field")]}
        viewerBreeding={buildFaceDownPermanent("viewer-breeding")}
        opponentBreeding={buildFaceDownPermanent("opponent-breeding")}
        viewerZones={EMPTY_ZONES}
        opponentZones={EMPTY_ZONES}
        viewerFieldEffects={[]}
        opponentFieldEffects={[]}
        breedingFocus={false}
      />
    </I18nProvider>,
  );
  await waitFor(() => expect(scene.props).toBeDefined());
  return scene.props as SceneProps;
}

it("keeps the local sleeves on the viewer's half of the 3D board", async () => {
  const { cards, zones } = await renderScene();
  expect(cards.get("viewer-field")?.topUrls).toEqual([SELECTED_SLEEVE]);
  expect(cards.get("viewer-breeding")?.topUrls).toEqual([SELECTED_SLEEVE]);
  expect(zones.get(`${Side.Viewer}:${ArenaZone.DECK.value}`)?.topUrls).toEqual([SELECTED_SLEEVE]);
  expect(zones.get(`${Side.Viewer}:${ArenaZone.SECURITY.value}`)?.topUrls).toEqual([SELECTED_SLEEVE]);
  expect(zones.get(`${Side.Viewer}:${ArenaZone.EGGS.value}`)?.topUrls).toEqual([SELECTED_EGG_SLEEVE]);

  expect(cards.get("opponent-field")?.topUrls).toEqual([DEFAULT_SLEEVE]);
  expect(cards.get("opponent-breeding")?.topUrls).toEqual([DEFAULT_SLEEVE]);
  expect(zones.get(`${Side.Opponent}:${ArenaZone.DECK.value}`)?.topUrls).toEqual([DEFAULT_SLEEVE]);
  expect(zones.get(`${Side.Opponent}:${ArenaZone.SECURITY.value}`)?.topUrls).toEqual([DEFAULT_SLEEVE]);
  expect(zones.get(`${Side.Opponent}:${ArenaZone.EGGS.value}`)?.topUrls).toEqual([DEFAULT_EGG_SLEEVE]);
});
