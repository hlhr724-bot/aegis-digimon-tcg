import type { CustomBuildResponse } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createCardBody, customCardFacts } from "#api/customCards/createCardBody.fixture";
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

const { playCost: _playCost, effectText: _effectText, ...printedFacts } = customCardFacts;
const tokenFacts = { ...printedFacts, name: "Minnow", kind: "Digimon", dp: 2000, isToken: true };
const callerCard = {
  facts: { ...customCardFacts, effectText: "[Main] Play 1 [Minnow] Token without paying the cost." },
  script: JSON.stringify({
    effects: [
      { trigger: "Main", actions: [{ kind: "PlayCustomToken", customTokens: ["Minnow"], count: 1, payCost: false }] },
    ],
  }),
};

function readSet(): Promise<OwnCustomSet> {
  return server.read({ method: "GET", path: `/account/custom-sets/${setId}`, user: author });
}

it("publishes a Token of the set with a card that plays it", async () => {
  await server.addCard({ user: author, setId, cardNumber: 2, facts: tokenFacts });
  const caller = await server.addCard({ user: author, setId, ...callerCard });
  expect(caller.scriptProblems).toEqual([]);
  const { build } = await server.publish({ user: author, setId });
  const path = `/community/custom-sets/${setId}/builds/${build}`;
  const payload = await server.read<CustomBuildResponse>({ method: "GET", path, user: author });
  expect(payload.cards[1]?.definition).toMatchObject({ isToken: true, maxCountInDeck: 0 });
});

it("marks the cards that play a Token when it is renamed, deleted or added back", async () => {
  const blocked = [{ code: "script_invalid", cardNumber: 1 }];
  await server.addCard({ user: author, setId, ...callerCard });
  expect((await readSet()).publishBlockers).toEqual(blocked);
  await server.addCard({ user: author, setId, cardNumber: 2, facts: tokenFacts });
  expect((await readSet()).publishBlockers).toEqual([]);
  await server.addCard({ user: author, setId, cardNumber: 2, facts: { ...tokenFacts, name: "Guppy" } });
  expect((await readSet()).publishBlockers).toEqual(blocked);
  const { updatedAt } = await server.addCard({ user: author, setId, cardNumber: 2, facts: tokenFacts });
  await server.call({
    method: "DELETE",
    path: `/account/custom-sets/${setId}/cards/2`,
    user: author,
    body: { expectedUpdatedAt: updatedAt },
  });
  expect((await readSet()).publishBlockers).toEqual(blocked);
});

it("refuses two Tokens with the same name", async () => {
  await server.addCard({ user: author, setId, facts: tokenFacts });
  const request = { method: "PUT", path: `/account/custom-sets/${setId}/cards/2`, user: author };
  expect(await server.getFailure({ ...request, body: createCardBody({ facts: tokenFacts }) })).toEqual({
    status: 422,
    error: CustomCardsError.INVALID_FACTS.value,
  });
});
