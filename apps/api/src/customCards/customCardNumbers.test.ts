import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomDecksResponse } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createCardBody } from "#api/customCards/createCardBody.fixture";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let setId: string;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  ({ setId } = await server.createSet({ user: author }));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

type MoveParams = { from: CustomSetCard; to: number };

function getMoveRequest({ from, to }: MoveParams) {
  return {
    method: "PUT",
    path: `/account/custom-sets/${setId}/cards/${to}`,
    user: author,
    body: {
      ...createCardBody({ faceImageHash: from.faceImageHash }),
      previousCardNumber: from.cardNumber,
      expectedUpdatedAt: from.updatedAt,
    },
  };
}

function readSet(): Promise<OwnCustomSet> {
  return server.read({ method: "GET", path: `/account/custom-sets/${setId}`, user: author });
}

it("moves a card to a new number and updates the decks of its author", async () => {
  const card = await server.addCard({ user: author, setId });
  await server.addCard({ user: author, setId, cardNumber: 2 });
  const contents = { name: "Tide rush", mainDeck: ["#001", "#002", "#001"], eggDeck: [] };
  await server.read({
    method: "PUT",
    path: `/account/custom-sets/${setId}/showcase-decks/showcase`,
    user: author,
    body: contents,
  });
  await server.read({
    method: "PUT",
    path: "/account/custom-decks/saved",
    user: author,
    body: { ...contents, setId },
  });
  const moved = await server.read<CustomSetCard>(getMoveRequest({ from: card, to: 77 }));
  expect(moved).toMatchObject({ cardNumber: 77, facts: { name: "Tidemon" } });
  const set = await readSet();
  expect(set.cards.map(({ cardNumber }) => cardNumber)).toEqual([2, 77]);
  expect(set.retiredCardNumbers ?? []).toEqual([]);
  expect(set.showcaseDecks[0]?.mainDeck).toEqual(["#077", "#002", "#077"]);
  const { decks } = await server.read<CustomDecksResponse>({
    method: "GET",
    path: "/account/custom-decks",
    user: author,
  });
  expect(decks[0]?.mainDeck).toEqual(["#077", "#002", "#077"]);
});

it("refuses a number that is taken, retired or changed in another tab", async () => {
  const card = await server.addCard({ user: author, setId });
  const other = await server.addCard({ user: author, setId, cardNumber: 2 });
  const taken = { status: 409, error: CustomCardsError.CARD_NUMBER_TAKEN.value };
  expect(await server.getFailure(getMoveRequest({ from: card, to: 2 }))).toEqual(taken);
  await server.call({
    method: "DELETE",
    path: `/account/custom-sets/${setId}/cards/2`,
    user: author,
    body: { expectedUpdatedAt: other.updatedAt },
  });
  expect(await server.getFailure(getMoveRequest({ from: card, to: 2 }))).toEqual(taken);
  const stale = { ...card, updatedAt: card.updatedAt - 1 };
  const changed = { status: 409, error: CustomCardsError.CARD_CHANGED.value };
  expect(await server.getFailure(getMoveRequest({ from: stale, to: 3 }))).toEqual(changed);
  expect(await server.getFailure(getMoveRequest({ from: { ...card, cardNumber: 9 }, to: 3 }))).toEqual(changed);
  expect((await readSet()).cards.map(({ cardNumber }) => cardNumber)).toEqual([1]);
});

it("keeps the number of a published card and lets a newer card move", async () => {
  const published = await server.addCard({ user: author, setId });
  await server.publish({ user: author, setId });
  const added = await server.addCard({ user: author, setId, cardNumber: 2 });
  expect(await server.getFailure(getMoveRequest({ from: published, to: 5 }))).toEqual({
    status: 409,
    error: CustomCardsError.CARD_NUMBER_LOCKED.value,
  });
  expect(await server.read(getMoveRequest({ from: added, to: 5 }))).toMatchObject({ cardNumber: 5 });
});
