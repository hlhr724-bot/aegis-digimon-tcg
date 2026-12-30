import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { artCropStorage } from "@/customCards/editor/art/artCropStorage";
import { getDraftCropKey } from "@/customCards/editor/art/getDraftCropKey";
import type { OwnCustomSet, CustomSetCardInput } from "@aegis/shared/customCards/CustomSetContracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { replaceSetCard } from "@/customCards/editor/draft/replaceSetCard";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { stubCanvasEncoder } from "@/customCards/face/testkit/stubCanvasEncoder";
import { WorkspaceAbout } from "@/customCards/lab/workspace/WorkspaceAbout";
import { SetWorkspaceScreen } from "@/customCards/lab/SetWorkspaceScreen";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";

const setId = "K7M4Q2XP";
const SET = `/account/custom-sets/${setId}`;
const IMAGES = `POST ${SET}/images`;
const HASH = "b".repeat(64);

type AnswerParams = { attempt: number };
type Params = {
  count: number;
  artImageHash?: string;
  answerImage?: (params: AnswerParams) => unknown;
  answerSave?: (params: AnswerParams & { cardNumber: number }) => unknown;
};

const refuse = (status: number, error: string) => new Response(JSON.stringify({ error }), { status });

function openSet({ count, artImageHash, answerImage, answerSave }: Params) {
  const [template] = createOwnSet().cards;
  const cards = Array.from({ length: count }, (_, index) => ({
    ...template!,
    facts: { ...template!.facts, name: `Tidemon ${index + 1}` },
    cardNumber: index + 1,
    faceImageHash: null,
    ...(artImageHash && { artMode: CustomCardArtMode.FRAMED.value, artImageHash }),
  }));
  const server = { set: createOwnSet({ cards }) };
  const saved: (CustomSetCardInput & { cardNumber: number })[] = [];
  let imageAttempts = 0;
  let saveAttempts = 0;
  const requests = stubLabFetch({
    [`GET ${SET}`]: () => server.set,
    ["GET /community/custom-sets/images/" + artImageHash]: () => new Response("original art"),
    [IMAGES]: () => {
      imageAttempts += 1;
      return answerImage?.({ attempt: imageAttempts }) ?? { hash: HASH };
    },
    ...Object.fromEntries(
      cards.map(({ cardNumber }) => [
        `PUT ${SET}/cards/${cardNumber}`,
        ({ body }: { body: unknown }) => {
          saveAttempts += 1;
          const refusal = answerSave?.({ attempt: saveAttempts, cardNumber });
          if (refusal) {
            return refusal;
          }
          const input = body as CustomSetCardInput;
          saved.push({ ...input, cardNumber });
          const card = { ...input, cardNumber, scriptProblems: [], updatedAt: 1 };
          server.set = replaceSetCard({ set: server.set, card });
          return card;
        },
      ]),
    ),
  });
  renderLabScreen({ signedIn: true, renderScreen: (props) => <SetWorkspaceScreen setId={setId} {...props} /> });
  return { requests, saved, server, countImages: () => requests.filter((request) => request === IMAGES).length };
}

async function makeImages(count: number) {
  fireEvent.click(await screen.findByRole("button", { name: `Make card images (${count})` }));
  return within(screen.getByRole("dialog", { name: "Make card images" }));
}

const getAnnouncement = () =>
  screen.getByRole("dialog", { name: "Make card images" }).querySelector(".aegis-sr-only")!.textContent;

beforeEach(stubCardEditorBrowser);

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("making the images of saved cards", () => {
  it.each([true, false])(
    "uses only the crop of the revision invalidated by a set code change (available %s)",
    async (available) => {
      const set = createOwnSet({ latestBuild: null, builds: [], visibility: CustomSetVisibility.DRAFT.value });
      const artImageHash = "b".repeat(64);
      const oldHash = "a".repeat(64);
      const recentHash = "c".repeat(64);
      const key = { setId, cardNumber: 1, artImageHash };
      const previous = {
        ...set.cards[0]!,
        artMode: CustomCardArtMode.FRAMED.value,
        artImageHash,
        faceImageHash: oldHash,
        updatedAt: 21,
      };
      set.cards = [previous];
      const oldCrop = { zoom: 1.2, offsetX: 0, offsetY: 0 };
      const recentCrop = { zoom: 2.5, offsetX: 0.12, offsetY: 0 };
      artCropStorage.write({ hash: oldHash, crop: oldCrop });
      artCropStorage.write({ hash: getDraftCropKey({ ...key, updatedAt: 21 }), crop: oldCrop });
      if (available) {
        artCropStorage.write({ hash: recentHash, crop: recentCrop });
      }
      const saved = { ...set, setCode: "SEA", cards: [{ ...previous, faceImageHash: null, updatedAt: 23 }] };
      stubLabFetch({
        ["PATCH " + SET]: ({ body }) => {
          expect(body).toEqual({
            setCode: "SEA",
            expectedDetails: { setCode: "TBR", name: set.name, description: set.description },
          });
          return {
            ...saved,
            invalidatedFaces: [{ cardNumber: 1, faceImageHash: recentHash, updatedAt: 22 }],
          };
        },
      });
      const changed = vi.fn<(set: OwnCustomSet) => void>();
      renderLabScreen({
        signedIn: true,
        renderScreen: ({ navigate }) => (
          <WorkspaceAbout
            navigate={navigate}
            isLeaveGuarded
            onShow={() => undefined}
            set={set}
            customBuild={{ setId, build: 0 }}
            onChanged={changed}
            onSaved={() => undefined}
            onReload={async () => undefined}
            onDelete={() => undefined}
          />
        ),
      });
      fireEvent.change(screen.getByDisplayValue("TBR"), { target: { value: "SEA" } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(changed).toHaveBeenCalledWith(saved));
      expect(artCropStorage.read(getDraftCropKey({ ...key, updatedAt: 23 }))).toEqual(
        available ? recentCrop : undefined,
      );
    },
  );

  it("rebuilds framed cards after a code change only when that card's framing is known", async () => {
    const artImageHash = "a".repeat(64);
    const crop = { zoom: 1.2, offsetX: 0.1, offsetY: 0, inherited: { zoom: 2, offsetX: 0, offsetY: 0.2 } };
    artCropStorage.write({
      hash: getDraftCropKey({ setId, cardNumber: 2, artImageHash, updatedAt: createOwnSet().cards[0]!.updatedAt }),
      crop,
    });
    const { saved, server } = openSet({ count: 2, artImageHash });
    await makeImages(1);
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();
    expect(saved).toMatchObject([
      { cardNumber: 2, artImageHash, artMode: CustomCardArtMode.FRAMED.value, expectedSetCode: server.set.setCode },
    ]);
    expect(artCropStorage.read(HASH)).toEqual(crop);
    expect(server.set.cards[0]!.faceImageHash).toBeNull();
  });

  it("draws, uploads and saves many cards one after another", async () => {
    const count = 30;
    let openUploads = 0;
    let mostOpenUploads = 0;
    const { requests, saved, server, countImages } = openSet({
      count,
      answerImage: () => {
        openUploads += 1;
        mostOpenUploads = Math.max(mostOpenUploads, openUploads);
        return undefined;
      },
      answerSave: () => {
        openUploads -= 1;
        return undefined;
      },
    });
    const originalFacts = server.set.cards.map(({ facts }) => facts);
    const dialog = await makeImages(count);
    expect(await dialog.findByText(`1 of ${count}`)).toBeTruthy();
    expect(await screen.findByText(`Card images made: ${count}`, undefined, { timeout: 4_000 })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Make card images/ })).toBeNull();
    expect(saved.map(({ cardNumber }) => cardNumber)).toEqual(originalFacts.map((_, index) => index + 1));
    expect(saved.map(({ facts }) => facts)).toEqual(originalFacts);
    expect(saved[0]).toMatchObject({ artMode: "none", artImageHash: null, faceImageHash: HASH, script: null });
    expect([countImages(), mostOpenUploads]).toEqual([count, 1]);
    expect(requests.filter((request) => request === `GET ${SET}`)).toHaveLength(3);
  });

  it("skips stale cards without stopping image generation for the rest of the set", async () => {
    const { saved, server } = openSet({
      count: 4,
      answerSave: ({ cardNumber }) => (cardNumber <= 3 ? refuse(409, "card_changed") : undefined),
    });
    const expectedUpdatedAt = server.set.cards[3]!.updatedAt;
    await makeImages(4);
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();
    expect(saved).toMatchObject([{ cardNumber: 4, expectedUpdatedAt }]);
  });

  it("announces the start and then every tenth card", async () => {
    openSet({ count: 12 });
    await screen.findByRole("button", { name: "Make card images (12)" });
    const announcements: (string | null)[] = [];
    const observer = new MutationObserver(() => {
      const text = document.querySelector(".cc-card-images .aegis-sr-only")?.textContent ?? null;
      if (text && text !== announcements.at(-1)) {
        announcements.push(text);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    const dialog = await makeImages(12);
    expect(dialog.queryByText("0 of 0")).toBeNull();
    expect(dialog.getByRole("progressbar").hasAttribute("value")).toBe(false);
    expect(await screen.findByText("Card images made: 12")).toBeTruthy();
    observer.disconnect();
    expect(announcements).toEqual([
      "Aegis is drawing each card and saving its image. Keep this page open.",
      "10 of 12",
    ]);
  });

  it("keeps the focus in the dialog when the run ends while the stop button has it", async () => {
    let releaseImage: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      releaseImage = resolve;
    });
    openSet({ count: 1, answerImage: () => refuse(422, "nsfw_image") });
    const answer = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).endsWith("/images")) {
        await held;
      }
      return answer(input, init);
    });
    const dialog = await makeImages(1);
    fireEvent.click(dialog.getAllByRole("button", { name: "Close" }).at(-1)!);
    dialog.getByRole("button", { name: "Stop and close" }).focus();
    releaseImage();
    expect(await dialog.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
  });

  it("lists the card whose image failed, keeps the others, and tries only that card again", async () => {
    const { saved, server, countImages } = openSet({
      count: 3,
      answerImage: ({ attempt }) => (attempt === 2 ? refuse(422, "nsfw_image") : undefined),
    });
    const dialog = await makeImages(3);
    expect((await dialog.findByRole("alert")).textContent).toContain("Cards without an image: 1");
    const items = dialog.getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(dialog.queryByText(/Aegis stopped/)).toBeNull();
    expect(getAnnouncement()).toBe("Card images made: 2");
    expect(items[0]!.textContent).toContain("Tidemon 2");
    expect(saved.map(({ cardNumber }) => cardNumber)).toEqual([1, 3]);
    expect(server.set.cards).toHaveLength(3);

    fireEvent.click(dialog.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Card images made: 3")).toBeTruthy();
    expect(saved.map(({ cardNumber }) => cardNumber)).toEqual([1, 3, 2]);
    expect(countImages()).toBe(4);
  });

  it("reports an image that the browser cannot draw without a request for it", async () => {
    const { countImages } = openSet({ count: 1 });
    stubCanvasEncoder({ getSize: () => null });
    const dialog = await makeImages(1);
    expect(await dialog.findByRole("alert")).toBeTruthy();
    expect(dialog.getByRole("listitem").textContent).toContain("Tidemon 1");
    expect(countImages()).toBe(0);
  });

  it.each([
    ["upload", IMAGES],
    ["save", `PUT ${SET}/cards/1`],
  ])("waits and tries again when the %s limit answers 429", async (step, limitedRequest) => {
    const answer = ({ attempt }: AnswerParams) => (attempt <= 2 ? refuse(429, "too_many_requests") : undefined);
    const { requests, saved } = openSet({
      count: 2,
      ...(step === "upload" ? { answerImage: answer } : { answerSave: answer }),
    });
    const countAttempts = () => requests.filter((request) => request === limitedRequest).length;
    await screen.findByRole("button", { name: "Make card images (2)" });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const dialog = await makeImages(2);
    await waitFor(() => expect(countAttempts()).toBe(1));
    await vi.advanceTimersByTimeAsync(2_000);
    await waitFor(() => expect(countAttempts()).toBe(2));
    expect(dialog.queryByRole("alert")).toBeNull();
    expect(dialog.getByText("The server is busy. Aegis will wait a few seconds and try again.")).toBeTruthy();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await screen.findByText("Card images made: 2")).toBeTruthy();
    expect(saved.map(({ cardNumber }) => cardNumber)).toEqual([1, 2]);
  });

  it("stops after three failures in a row and starts the next try with the cards it did not reach", async () => {
    let isDown = true;
    const { saved, countImages } = openSet({
      count: 5,
      answerImage: () => (isDown ? refuse(503, "moderation_unavailable") : undefined),
    });
    const dialog = await makeImages(5);
    expect((await dialog.findByRole("alert")).textContent).toContain("Cards without an image: 5");
    expect(dialog.getByText("Aegis stopped because 3 cards in a row failed. Cards it did not try: 2.")).toBeTruthy();
    expect(countImages()).toBe(3);
    isDown = false;
    fireEvent.click(dialog.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Card images made: 5")).toBeTruthy();
    expect(saved.map(({ cardNumber }) => cardNumber)).toEqual([4, 5, 1, 2, 3]);
  });

  it("says what is left before it closes, stops there, and continues later from the card list", async () => {
    let releaseImage: (response: Response) => void = () => undefined;
    const heldImage = new Promise<Response>((resolve) => {
      releaseImage = resolve;
    });
    const { saved, countImages } = openSet({ count: 3 });
    const answer = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((input, init) =>
      String(input).endsWith("/images") && countImages() === 1
        ? answer(input, init).then(() => heldImage)
        : answer(input, init),
    );
    const dialog = await makeImages(3);
    expect(await dialog.findByText("1 of 3")).toBeTruthy();
    await waitFor(() => expect(countImages()).toBe(2));
    fireEvent.click(dialog.getAllByRole("button", { name: "Close" }).at(-1)!);
    expect(dialog.getByText("Cards without an image: 2").closest("[role]")).toBe(screen.getByRole("dialog"));
    expect(dialog.getByText(/Your cards are saved\./).closest("[role=status]")).toBeTruthy();
    const stopButton = dialog.getByRole("button", { name: "Stop and close" });
    const continueButton = dialog.getByRole("button", { name: "Keep going" });
    expect(stopButton.nextElementSibling).toBe(continueButton);
    fireEvent.click(dialog.getByRole("button", { name: "Keep going" }));
    expect(dialog.queryByText(/Cards without an image/)).toBeNull();
    fireEvent.click(dialog.getAllByRole("button", { name: "Close" }).at(-1)!);
    fireEvent.click(dialog.getByRole("button", { name: "Stop and close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    releaseImage(new Response(JSON.stringify({ hash: HASH })));

    await makeImages(1);
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();
    expect(saved.map(({ cardNumber }) => cardNumber)).toEqual([1, 2, 3]);
  });

  it("explains a set that cannot be loaded and tries again", async () => {
    openSet({ count: 1 });
    await screen.findByRole("button", { name: "Make card images (1)" });
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const dialog = await makeImages(1);
    expect((await dialog.findByRole("alert")).textContent).toContain("Check your connection");
    fireEvent.click(dialog.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();
  });
});
