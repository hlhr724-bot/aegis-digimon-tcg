// @vitest-environment jsdom
import type { ReactElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { CardFull, CardMini, CoverThumb } from "@/design/cards";
import { CardZoomPreview } from "@/design/CardZoomPreview";
import { LogCardThumbnail } from "@/game/log/LogCardThumbnail";
import { CardArt } from "@/game/overlay/CardArt";
import { SecurityCardSlot } from "@/game/SecurityCardSlot";
import { I18nProvider } from "@/i18n/I18nProvider";

const payload = createCustomBuildPayload({ build: 21 });
const customCardId = payload.cards[0]!.definition.cardId;

const cardViews: [string, (cardId: string) => ReactElement][] = [
  ["CardFull", (cardId) => <CardFull cardId={cardId} zoomOnHover={false} />],
  ["CardMini", (cardId) => <CardMini cardId={cardId} zoomOnHover={false} />],
  ["CoverThumb", (cardId) => <CoverThumb coverCardId={cardId} />],
  ["CardArt", (cardId) => <CardArt cardId={cardId} width={120} />],
  ["CardZoomPreview", (cardId) => <CardZoomPreview cardId={cardId} x={0} y={0} fallbackIndex={0} />],
  ["LogCardThumbnail", (cardId) => <LogCardThumbnail cardId={cardId} />],
  ["SecurityCardSlot", (cardId) => <SecurityCardSlot cardId={cardId} faceUp />],
];

beforeAll(async () => {
  stubCustomCardsFetch({ "/builds/21": payload });
  await customBuildStore.load({ setId: payload.setId, build: 21 });
  vi.unstubAllGlobals();
});

afterEach(() => cleanup());

describe.each(cardViews)("the custom mark on %s", (_name, renderCard) => {
  const countMarks = (cardId: string) => {
    render(<I18nProvider>{renderCard(cardId)}</I18nProvider>);
    return document.querySelectorAll("[data-custom-mark]").length;
  };

  it("appears once on a custom card and never on an official card", () => {
    expect(countMarks(customCardId)).toBe(1);
    cleanup();
    expect(countMarks("BT1-010")).toBe(0);
  });
});

it("never prints the internal id of a custom card", () => {
  const { container } = render(
    <I18nProvider>
      <CardFull cardId={customCardId} zoomOnHover={false} />
      <LogCardThumbnail cardId={customCardId} />
    </I18nProvider>,
  );
  expect(container.innerHTML).not.toContain(customCardId);
});
