import { customBuildVersion } from "@/customCards/builds/customBuildVersion";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { registerCustomCardDefinitions } from "@aegis/shared/customCards/registerCustomCardDefinitions";
import { registerCustomCompiledCards } from "@aegis/shared/customCards/registerCustomCompiledCards";
import { releaseCustomCardDefinitions } from "@aegis/shared/customCards/releaseCustomCardDefinitions";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { buildCustomCardDefinitions } from "@aegis/shared/customCards/buildCustomCardDefinitions";
import type { CustomBuildEntry } from "@/customCards/builds/CustomBuildEntry";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import type { CustomSetDraft } from "@/customCards/builds/CustomSetDraft";
import type { CustomSetIdentity } from "@/customCards/builds/CustomSetIdentity";
import { customKeywordRegistry } from "@/customCards/builds/customKeywordRegistry";
import { draftBuildNumber } from "@/customCards/builds/draftBuildNumber";
import { getMostUsedColors } from "@/customCards/builds/getMostUsedColors";

const entries = new Map<string, CustomBuildEntry>();
const identities = new Map<string, CustomSetIdentity>();
const requests = new Map<string, Promise<void>>();
const draftCardIds = new Map<string, readonly string[]>();
async function requestBuild(reference: CustomBuildReference): Promise<void> {
  const key = formatCustomBuildReference(reference);
  entries.set(key, { status: CustomBuildStatus.LOADING.value });
  customBuildVersion.publishChange();
  try {
    const payload = await customCardsApi.getBuild(reference);
    const definitions = payload.cards.map(({ definition }) => definition);
    registerCustomCardDefinitions(definitions);
    registerCustomCompiledCards(payload.cards);
    customKeywordRegistry.register({ customBuild: reference, keywords: payload.keywords ?? [] });
    identities.set(key, {
      name: payload.name,
      colors: getMostUsedColors({ cards: definitions }),
      iconImageHash: payload.iconImageHash,
    });
    entries.set(key, { status: CustomBuildStatus.READY.value, payload });
  } catch {
    entries.set(key, { status: CustomBuildStatus.FAILED.value });
  } finally {
    requests.delete(key);
    customBuildVersion.publishChange();
  }
}

export const customBuildStore = {
  load: (reference: CustomBuildReference): Promise<void> => {
    const key = formatCustomBuildReference(reference);
    if (entries.get(key)?.status === CustomBuildStatus.READY.value) {
      return Promise.resolve();
    }
    const request = requests.get(key) ?? requestBuild(reference);
    requests.set(key, request);
    return request;
  },
  get: (reference: CustomBuildReference): CustomBuildEntry | undefined =>
    entries.get(formatCustomBuildReference(reference)),
  getSetIdentity: (reference: CustomBuildReference): CustomSetIdentity | undefined =>
    identities.get(formatCustomBuildReference(reference)),
  registerDraft: (draft: CustomSetDraft): void => {
    const definitions = buildCustomCardDefinitions({
      ...draft,
      customBuild: { setId: draft.setId, build: draftBuildNumber },
    });
    releaseCustomCardDefinitions(draftCardIds.get(draft.setId) ?? []);
    registerCustomCardDefinitions(definitions);
    draftCardIds.set(
      draft.setId,
      definitions.map((definition) => definition.cardId),
    );
    identities.set(formatCustomBuildReference({ setId: draft.setId, build: draftBuildNumber }), {
      name: draft.name,
      colors: draft.colors.length > 0 ? draft.colors.slice(0, 2) : getMostUsedColors({ cards: definitions }),
      iconImageHash: draft.iconImageHash,
    });
    customBuildVersion.publishChange();
  },
  releaseDraft: (setId: string): void => {
    releaseCustomCardDefinitions(draftCardIds.get(setId) ?? []);
    draftCardIds.delete(setId);
    identities.delete(formatCustomBuildReference({ setId, build: draftBuildNumber }));
    customBuildVersion.publishChange();
  },
};
