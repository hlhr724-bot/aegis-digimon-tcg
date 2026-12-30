import type { CreateCustomBuildResponse } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomImageUploadResponse, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import type { Page } from "@playwright/test";
import { renderCardFace } from "./renderCardFace";
import { seedCustomDeck } from "./seedCustomDeck";
import { seededCardCount } from "./seededCardCount";
import type { MemoryAccount, MemoryApi } from "./startMemoryApi";

type Params = {
  api: MemoryApi;
  account: MemoryAccount;
  page: Page;
  name: string;
  setCode: string;
  cardChanges?: Partial<CustomCardFacts>;
  script?: string;
};

export type SeededSet = { setId: string; build: number; name: string; setCode: string; deckName: string };

export async function seedCustomSet({
  api,
  account,
  page,
  name,
  setCode,
  cardChanges,
  script,
}: Params): Promise<SeededSet> {
  await page.goto("/community/custom");
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode, name, description: "" },
  });
  const cardNumbers = Array.from({ length: seededCardCount }, (_, index) => index + 1);
  for (const cardNumber of cardNumbers) {
    const facts: CustomCardFacts = {
      name: `${name} ${cardNumber}`,
      kind: CardKind.Digimon,
      colors: [CardColor.Red],
      level: 3,
      playCost: 1,
      dp: 3000,
      evoCosts: [],
      attributes: [],
      types: [],
      ...cardChanges,
    };
    const image = await renderCardFace({ page, facts, setName: name, setCode, cardNumber });
    const { hash } = await api.request<CustomImageUploadResponse>({
      account,
      method: "POST",
      path: `/account/custom-sets/${setId}/images`,
      image,
    });
    await api.request({
      account,
      method: "PUT",
      path: `/account/custom-sets/${setId}/cards/${cardNumber}`,
      body: { facts, artMode: "none", artImageHash: null, faceImageHash: hash, script: script ?? null },
    });
  }
  const { updatedAt } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  const published = await api.request<CreateCustomBuildResponse>({
    account,
    method: "POST",
    path: `/account/custom-sets/${setId}/builds`,
    body: { kind: "published", notes: "", expectedUpdatedAt: updatedAt },
  });
  if (!published.ok) {
    throw new Error(JSON.stringify(published.blockers));
  }
  const set = { setId, build: published.build.build, name, setCode };
  const { deckName } = await seedCustomDeck({ api, account, set });
  return { ...set, deckName };
}
