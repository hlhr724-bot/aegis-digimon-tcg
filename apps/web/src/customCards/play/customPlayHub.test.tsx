import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { SetDecks } from "@/customCards/lab/setPage/SetDecks";
import { CustomPlayHub } from "@/customCards/play/CustomPlayHub";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import type { AppRoute } from "@/routes";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { I18nProvider } from "@/i18n/I18nProvider";

const officialCopies = [
  "BT1-010",
  "BT1-011",
  "BT1-012",
  "BT1-013",
  "BT1-014",
  "BT1-015",
  "BT1-016",
  "BT1-017",
  "BT1-018",
];

function buildMainDeck(customCardId: string) {
  return [
    ...Array<string>(4).fill(customCardId),
    ...officialCopies.flatMap((cardId) => Array<string>(4).fill(cardId)),
    ...Array<string>(4).fill("BT1-019"),
    ...Array<string>(4).fill("BT1-020"),
    ...Array<string>(2).fill("BT1-021"),
  ];
}

beforeEach(() => localStorage.setItem("aegis.locale", "en"));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type HubParams = {
  build: number;
  isScripted?: boolean;
  kind?: CustomBuildPayload["kind"];
  target?: Partial<CustomPlayTarget>;
  signedIn?: boolean;
  showcaseIds?: string[];
};

function openHub({
  build,
  isScripted = true,
  kind = "published",
  target,
  signedIn = true,
  showcaseIds = ["tide"],
}: HubParams) {
  const setId = "K7M4Q2XP";
  const version = kind === "preview" ? null : 3;
  const base = createCustomBuildPayload({ build, kind, version, cards: [{ cardNumber: 6, isScripted }] });
  const customCardId = base.cards[0]!.definition.cardId;
  const mainDeck = buildMainDeck(customCardId);
  const showcaseNames = ["High Tide", "Low Tide"];
  const showcaseDecks = showcaseIds.map((deckId, index) => ({
    deckId,
    name: showcaseNames[index],
    mainDeck,
    eggDeck: [],
  }));
  const summary = { setId, build, version, kind, notes: "", cardCount: 1, manualCount: 0, byteSize: 1, createdAt: 1 };
  const profile = { setId, name: base.name, authorName: base.authorName, colors: [], latestBuild: summary };
  stubCustomCardsFetch({
    "/library": { sets: signedIn ? [{ set: profile, addedBuild: summary, addedAt: 1 }] : [] },
    "/account/custom-sets": { sets: [] },
    "/custom-decks": { decks: [] },
    "/queue": { anyWaitingCount: 2, sets: [{ setId, build, waitingCount: 1 }] },
    [`/builds/${build}`]: { ...base, showcaseDecks },
    [`/custom-sets/${setId}`]: { ...profile, builds: [summary], libraryBuild: signedIn ? build : null },
    "/custom-sets": { sets: signedIn ? [] : [profile], hasMore: false },
  });
  const onStartMatch = vi.fn<(...values: unknown[]) => void>();
  render(
    <I18nProvider>
      <CustomPlayHub
        signedIn={signedIn}
        onSignIn={() => undefined}
        navigate={() => undefined}
        target={{ kind: "play", ...target }}
        onStartMatch={onStartMatch}
      />
    </I18nProvider>,
  );
  return { onStartMatch, deck: { name: "High Tide", mainDeck, eggDeck: [] }, customBuild: { setId, build } };
}

function chooseBotDeck(name: string) {
  const { value } = screen.getByRole<HTMLOptionElement>("option", { name });
  fireEvent.change(screen.getByLabelText("Bot deck"), { target: { value } });
}

it("enters the open queue unless the player limits the match to the same set and version", async () => {
  const { onStartMatch, deck, customBuild } = openHub({ build: 41 });
  const start = await screen.findByRole("button", { name: "Enter queue" });
  expect(await screen.findByText("2 players are waiting now.")).toBeTruthy();
  fireEvent.click(start);
  expect(onStartMatch).toHaveBeenLastCalledWith({ customBuild, mode: "queue", deck, queueScope: "any_set" });
  fireEvent.click(await screen.findByText("Advanced settings"));
  fireEvent.click(screen.getByRole("switch", { name: /Same set and version only/ }));
  expect(await screen.findByText("1 player is waiting now.")).toBeTruthy();
  fireEvent.click(start);
  expect(onStartMatch).toHaveBeenLastCalledWith({ customBuild, mode: "queue", deck, queueScope: "same_build" });
});

it("picks a custom deck using the regular lobby deck tiles", async () => {
  const { onStartMatch, deck } = openHub({ build: 48, showcaseIds: ["tide", "low"] });
  const select = await screen.findByRole("button", { name: "Low Tide" });
  fireEvent.click(select);
  expect(select.getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByRole("combobox", { name: "Set" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Enter queue" }));
  expect(onStartMatch).toHaveBeenCalledWith(expect.objectContaining({ deck: { ...deck, name: "Low Tide" } }));
});

it("plays the visible showcase even when the library and a personal deck have a different version", async () => {
  const base = createCustomBuildPayload({ build: 71, version: 2 });
  const personal = createCustomBuildPayload({ build: 70, version: 1, cards: [{ cardNumber: 7 }] });
  const { setId, build } = base;
  const mainDeck = buildMainDeck(base.cards[0]!.definition.cardId);
  const showcase = { deckId: "starter", name: "Current example", mainDeck, eggDeck: [] };
  const payload = { ...base, showcaseDecks: [showcase] };
  stubCustomCardsFetch({
    "/library": { sets: [{ set: { setId, latestBuild: { build } }, addedBuild: { build: 70 } }] },
    "/account/custom-sets": { sets: [] },
    "/custom-sets": { sets: [], hasMore: false },
    "/custom-decks": {
      decks: [{ setId, deckId: "starter", name: "My starter", mainDeck: buildMainDeck("#007"), eggDeck: [] }],
    },
    "/builds/70": personal,
    "/builds/71": payload,
  });
  await customBuildStore.load({ setId, build });
  const navigate = vi.fn<(route: AppRoute) => void>();
  const onStartMatch = vi.fn<(request: CustomMatchRequest) => void>();
  const view = render(
    <I18nProvider>
      <SetDecks payload={payload} navigate={navigate} />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
  const target = navigate.mock.calls[0]![0].customCards;
  assert(target?.kind === "play");
  expect(target).toMatchObject({ setId, build, deckId: showcase.deckId, isShowcase: true });
  view.unmount();
  render(
    <I18nProvider>
      <CustomPlayHub
        signedIn
        onSignIn={() => undefined}
        navigate={navigate}
        target={target}
        onStartMatch={onStartMatch}
      />
    </I18nProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Play the bot" }));
  expect(onStartMatch).toHaveBeenCalledWith(
    expect.objectContaining({
      customBuild: { setId, build },
      deck: expect.objectContaining({ name: showcase.name, mainDeck }),
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "My starter" }));
  fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
  expect(onStartMatch).toHaveBeenLastCalledWith(
    expect.objectContaining({
      customBuild: { setId, build: 70 },
      deck: expect.objectContaining({
        name: "My starter",
        mainDeck: buildMainDeck(personal.cards[0]!.definition.cardId),
      }),
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  expect(navigate).toHaveBeenLastCalledWith(
    expect.objectContaining({ customCards: { kind: "deck", deckId: "starter", build: 70 } }),
  );
});

it("requires another explicit selection when the requested deck is unavailable", async () => {
  openHub({ build: 72, target: { setId: "K7M4Q2XP", deckId: "removed", isShowcase: true } });
  expect(await screen.findByText("This deck is not available.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Enter queue" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "High Tide" }));
  expect(screen.getByRole("button", { name: "Enter queue" })).toBeTruthy();
});

function openTwoSets(target: Partial<CustomPlayTarget> = {}) {
  const first = createCustomBuildPayload({ setId: "K7M4Q2XP", build: 65 });
  const second = createCustomBuildPayload({ setId: "M5TK9W2P", build: 67 });
  const builds = [first, second].map((payload, index) => ({
    ...payload,
    showcaseDecks: [
      {
        deckId: "starter",
        name: index === 0 ? "First starter" : "Second starter",
        mainDeck: buildMainDeck(payload.cards[0]!.definition.cardId),
        eggDeck: [],
      },
    ],
  }));
  stubCustomCardsFetch({
    "/library": {
      sets: builds.map(({ setId, build }) => ({
        set: { setId, latestBuild: { build: build + 1 } },
        addedBuild: { build },
      })),
    },
    "/custom-decks": { decks: [] },
    "/account/custom-sets": { sets: [] },
    "/custom-sets": { sets: [], hasMore: false },
    "/builds/65": builds[0],
    "/builds/67": builds[1],
    "/queue": { anyWaitingCount: 0, sets: [] },
  });
  const onStartMatch = vi.fn<(...values: unknown[]) => void>();
  render(
    <I18nProvider>
      <CustomPlayHub
        signedIn
        onSignIn={() => undefined}
        navigate={() => undefined}
        target={{ kind: "play", setId: first.setId, deckId: "starter", isShowcase: true, ...target }}
        onStartMatch={onStartMatch}
      />
    </I18nProvider>,
  );
  return { builds, onStartMatch };
}

it("queues with the selected deck's saved version across sets with matching showcase IDs", async () => {
  const { builds, onStartMatch } = openTwoSets();
  expect((await screen.findByRole("button", { name: "First starter" })).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Second starter" }));
  fireEvent.click(screen.getByRole("button", { name: "Enter queue" }));
  expect(onStartMatch).toHaveBeenCalledWith({
    customBuild: { setId: builds[1]!.setId, build: builds[1]!.build },
    mode: "queue",
    deck: expect.objectContaining({ name: "Second starter", mainDeck: builds[1]!.showcaseDecks[0]!.mainDeck }),
    queueScope: "any_set",
  });
});

it.each([
  ["queue", "switch", /Same set and version only/, "Enter queue", { queueScope: "same_build" }],
  ["bot", "button", "Beginner", "Play the bot", { botDifficulty: "beginner" }],
  ["private_automatic", "button", "Manual table", "Create room", { mode: "private_manual" }],
] as const)(
  "keeps the chosen %s setting when the player picks a deck of another set",
  async (mode, role, name, start, expected) => {
    const { builds, onStartMatch } = openTwoSets({ mode });
    fireEvent.click(await screen.findByText("Advanced settings"));
    fireEvent.click(screen.getByRole(role, { name }));
    fireEvent.click(screen.getByRole("button", { name: "Second starter" }));
    fireEvent.click(screen.getByRole("button", { name: start }));
    const { setId, build } = builds[1]!;
    expect(onStartMatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ customBuild: { setId, build }, ...expected }),
    );
  },
);

it("returns the bot to the official deck when the next set lacks the chosen showcase deck", async () => {
  const { onStartMatch } = openTwoSets({ mode: "bot" });
  fireEvent.click(await screen.findByText("Advanced settings"));
  chooseBotDeck("Showcase deck: First starter");
  fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
  expect(onStartMatch.mock.lastCall![0]).toHaveProperty("botDeck.name", "First starter");
  for (const name of ["Second starter", "First starter"]) {
    fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.getByLabelText("Bot deck")).toHaveProperty("value", "official");
    fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
    expect(onStartMatch.mock.lastCall![0]).not.toHaveProperty("botDeck");
  }
});

it("tells the official and mirror bot decks apart from showcase decks with the same ids", async () => {
  const { onStartMatch } = openHub({ build: 49, showcaseIds: ["official", "mirror"], target: { mode: "bot" } });
  fireEvent.click(await screen.findByText("Advanced settings"));
  fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
  expect(onStartMatch.mock.lastCall![0]).not.toHaveProperty("botDeck");
  for (const [option, botDeck] of [
    ["Mirror my deck", "High Tide"],
    ["Showcase deck: Low Tide", "Low Tide"],
    ["Showcase deck: High Tide", "High Tide"],
  ] as const) {
    chooseBotDeck(option);
    fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
    expect(onStartMatch.mock.lastCall![0]).toHaveProperty("botDeck.name", botDeck);
  }
});

it("starts a bot match with the chosen opponent deck and strength", async () => {
  const { onStartMatch, deck, customBuild } = openHub({ build: 42, target: { mode: "bot" } });
  await screen.findByRole("button", { name: "Play the bot" });
  fireEvent.click(await screen.findByText("Advanced settings"));
  expect(screen.queryByRole("button", { name: "Expert" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Beginner" }));
  fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
  expect(onStartMatch).toHaveBeenLastCalledWith({ customBuild, mode: "bot", deck, botDifficulty: "beginner" });
  fireEvent.change(screen.getByLabelText("Bot deck"), { target: { value: "mirror" } });
  fireEvent.click(screen.getByRole("button", { name: "Play the bot" }));
  expect(onStartMatch).toHaveBeenLastCalledWith({
    customBuild,
    mode: "bot",
    deck,
    botDeck: deck,
    botDifficulty: "beginner",
  });
});

it("creates a private room with the chosen table", async () => {
  const { onStartMatch, deck, customBuild } = openHub({ build: 43, target: { mode: "private_automatic" } });
  await screen.findByRole("button", { name: "Create room" });
  fireEvent.click(screen.getByRole("button", { name: "Create room" }));
  expect(onStartMatch).toHaveBeenLastCalledWith({ customBuild, mode: "private_automatic", deck });
  fireEvent.click(await screen.findByText("Advanced settings"));
  fireEvent.click(screen.getByRole("button", { name: "Manual table" }));
  fireEvent.click(screen.getByRole("button", { name: "Create room" }));
  expect(onStartMatch).toHaveBeenLastCalledWith({ customBuild, mode: "private_manual", deck });
});

it("opens the same room again after a rematch", async () => {
  const { onStartMatch } = openHub({
    build: 44,
    target: { setId: "K7M4Q2XP", build: 44, mode: "private_automatic", roomCode: "ABC234", hostsRoom: true },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Create room" }));
  expect(onStartMatch).toHaveBeenLastCalledWith(
    expect.objectContaining({ mode: "private_automatic", room: { code: "ABC234", host: true } }),
  );
});

it.each([
  ["queue", "Enter queue"],
  ["bot", "Play the bot"],
] as const)("blocks %s for a Manual card without switching to a private room", async (mode, label) => {
  openHub({ build: 45, isScripted: false, target: { mode } });
  expect(await screen.findByRole("button", { name: label })).toHaveProperty("disabled", true);
  expect(screen.getByText(/Tide Card 6/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Create room" })).toBeNull();
});

it("offers only the manual table for Manual cards in a private match", async () => {
  const { onStartMatch } = openHub({ build: 45, isScripted: false, target: { mode: "private_automatic" } });
  fireEvent.click(await screen.findByText("Advanced settings"));
  expect(await screen.findByRole("button", { name: "Automatic table" })).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "Create room" }));
  expect(onStartMatch).toHaveBeenLastCalledWith(expect.objectContaining({ mode: "private_manual" }));
});

it("blocks preview decks in Quick Match", async () => {
  openHub({ build: 46, kind: "preview" });
  expect(await screen.findByRole("button", { name: "Enter queue" })).toHaveProperty("disabled", true);
  expect(screen.getByText(/This is a preview/)).toBeTruthy();
});

it("plays a preview against the bot", async () => {
  openHub({ build: 46, kind: "preview", target: { mode: "bot" } });
  expect(await screen.findByRole("button", { name: "Play the bot" })).toHaveProperty("disabled", false);
});

it("opens the first listed set for a player without an account", async () => {
  const { onStartMatch, deck, customBuild } = openHub({ build: 47, signedIn: false, target: { mode: "bot" } });
  fireEvent.click(await screen.findByRole("button", { name: "Play the bot" }));
  expect(onStartMatch).toHaveBeenLastCalledWith(expect.objectContaining({ customBuild, mode: "bot", deck }));
  expect(screen.queryByText("Play without an account")).toBeNull();
  expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
});

it("sends a player without sets to the set browser", async () => {
  stubCustomCardsFetch({
    "/library": { sets: [] },
    "/custom-decks": { decks: [] },
    "/account/custom-sets": { sets: [] },
    "/custom-sets": { sets: [], hasMore: false },
  });
  render(
    <I18nProvider>
      <CustomPlayHub
        signedIn
        onSignIn={() => undefined}
        navigate={() => undefined}
        target={{ kind: "play" }}
        onStartMatch={() => undefined}
      />
    </I18nProvider>,
  );
  expect(await screen.findByText("You have no sets yet")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Browse sets" }).getAttribute("href")).toBe("/community/custom");
  expect(screen.getByRole("link", { name: "Card Lab" }).getAttribute("href")).toBe("/community/custom/lab");
});

it("tells a signed-out player how to play instead of saying they have no sets", async () => {
  stubCustomCardsFetch({ "/custom-sets": { sets: [], hasMore: false } });
  render(
    <I18nProvider>
      <CustomPlayHub
        signedIn={false}
        onSignIn={() => undefined}
        navigate={() => undefined}
        target={{ kind: "play" }}
        onStartMatch={() => undefined}
      />
    </I18nProvider>,
  );
  expect(await screen.findByText("Play without an account")).toBeTruthy();
  expect(screen.queryByText("You have no sets yet")).toBeNull();
  expect(screen.getByRole("link", { name: "Browse sets" })).toBeTruthy();
});

it("keeps the preview deck builder usable when another deck lost access to its set", async () => {
  const setId = "K7M4Q2XP";
  const build = 783;
  const payload = createCustomBuildPayload({ setId, build, kind: CustomBuildKind.PREVIEW.value, version: null });
  stubCustomCardsFetch({
    "/library": { sets: [] },
    "/account/custom-sets": {
      sets: [
        {
          setId,
          moderation: { state: CustomSetModerationState.OK.value },
          visibility: CustomSetVisibility.DRAFT.value,
          cardCount: 1,
          latestBuild: null,
        },
      ],
    },
    "/custom-decks": { decks: [{ setId: "M5TK9W2P", deckId: "old", name: "Old deck", mainDeck: [], eggDeck: [] }] },
    "/custom-sets": { sets: [], hasMore: false },
    "/builds/783": payload,
  });
  const navigate = vi.fn<(route: unknown) => void>();
  render(
    <I18nProvider>
      <CustomPlayHub
        signedIn
        onSignIn={() => undefined}
        navigate={navigate}
        target={{ kind: "play", mode: CustomPlayMode.BOT.value, setId, build }}
        onStartMatch={() => undefined}
      />
    </I18nProvider>,
  );
  fireEvent.click(await screen.findByRole("link", { name: "Build deck" }));
  expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ customCards: { kind: "showcaseDeck", setId } }));
  expect(screen.queryByText("Could not load your decks")).toBeNull();
});
