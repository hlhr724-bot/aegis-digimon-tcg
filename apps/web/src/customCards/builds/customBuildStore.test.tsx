// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import type { CustomSetDraft } from "@/customCards/builds/CustomSetDraft";
import { draftBuildNumber } from "@/customCards/builds/draftBuildNumber";
import { useDraftCustomBuild } from "@/customCards/builds/useDraftCustomBuild";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { CardFull } from "@/design/cards";
import { I18nProvider } from "@/i18n/I18nProvider";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const buildPath = (build: number) => `/custom-sets/K7M4Q2XP/builds/${build}`;
const cardIdOf = (build: number) => formatCustomCardId({ setId: "K7M4Q2XP", build, cardNumber: 6 });

function createDraft(names: readonly string[]): CustomSetDraft {
  return {
    setId: "K7M4Q2XP",
    setCode: "TBR",
    name: "Tidebreak Rebellion",
    colors: [CardColor.Blue],
    cards: names.map((name, index) => ({
      cardNumber: index + 1,
      facts: { name, kind: CardKind.Digimon, colors: [CardColor.Blue], evoCosts: [], attributes: [], types: [] },
      faceImageHash: null,
      script: null,
      scriptProblems: [],
    })),
  };
}

describe("the custom build store", () => {
  it("asks once for a build that several screens need and re-renders its cards", async () => {
    const reference = { setId: "K7M4Q2XP", build: 11 };
    const fetchStub = stubCustomCardsFetch({ [buildPath(11)]: createCustomBuildPayload({ build: 11 }) });
    render(
      <I18nProvider>
        <CardFull cardId={cardIdOf(11)} zoomOnHover={false} />
      </I18nProvider>,
    );
    expect(screen.queryByRole("img", { name: "Custom" })).toBeNull();
    await act(async () => {
      await Promise.all([customBuildStore.load(reference), customBuildStore.load(reference)]);
    });
    await customBuildStore.load(reference);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(customBuildStore.get(reference)?.status).toBe("ready");
    expect(screen.getByRole("img", { name: "Custom" })).toBeTruthy();
  });

  it("reports a failed load and loads on the next try", async () => {
    const reference = { setId: "K7M4Q2XP", build: 12 };
    stubCustomCardsFetch({});
    await customBuildStore.load(reference);
    expect(customBuildStore.get(reference)?.status).toBe("failed");
    expect(getCardDefinition(cardIdOf(12))).toBeUndefined();
    stubCustomCardsFetch({ [buildPath(12)]: createCustomBuildPayload({ build: 12 }) });
    await customBuildStore.load(reference);
    expect(customBuildStore.get(reference)?.status).toBe("ready");
    expect(getCardDefinition(cardIdOf(12))?.nameEn).toBe("Tide Card 6");
  });

  it("replaces the draft cards when the draft changes and releases them with the editor", () => {
    function DraftEditor({ draft }: { draft: CustomSetDraft }) {
      useDraftCustomBuild(draft);
      return null;
    }
    const draftCardId = (cardNumber: number) =>
      formatCustomCardId({ setId: "K7M4Q2XP", build: draftBuildNumber, cardNumber });
    const editor = render(<DraftEditor draft={createDraft(["Old name", "Removed card"])} />);
    expect(getCardDefinition(draftCardId(2))?.nameEn).toBe("Removed card");
    editor.rerender(<DraftEditor draft={createDraft(["New name"])} />);
    expect(getCardDefinition(draftCardId(1))?.nameEn).toBe("New name");
    expect(getCardDefinition(draftCardId(2))).toBeUndefined();
    editor.unmount();
    expect(getCardDefinition(draftCardId(1))).toBeUndefined();
  });
});
