import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { ReplayComments } from "@/replays/comments/ReplayComments";

const MATCH_ID = "00000000-0000-4000-8000-000000000042";
const comment = {
  id: 1,
  author: { id: "bob", displayName: "Bob" },
  frameIndex: 7,
  turn: 3,
  body: "Why not block here?",
  createdAt: 1,
  canDelete: false,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderComments(onJump = vi.fn<(index: number) => void>(), onWrite?: () => void) {
  render(
    <I18nProvider>
      <ReplayComments matchId={MATCH_ID} index={4} turn={2} onJump={onJump} onWrite={onWrite} />
    </I18nProvider>,
  );
  return onJump;
}

it("tells the player to hold the moment when the viewer starts a comment", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => Response.json({ available: true, replayId: null, comments: [comment] })),
  );
  const onWrite = vi.fn<() => void>();
  renderComments(undefined, onWrite);

  fireEvent.focus(await screen.findByLabelText("Comment on this moment"));

  expect(onWrite).toHaveBeenCalledOnce();
});

it("jumps to a comment's moment and posts a reply at the shown moment", async () => {
  const fetcher = vi.fn<typeof fetch>(async (_input, init) =>
    Response.json({
      available: true,
      replayId: null,
      comments:
        init?.method === "POST"
          ? [{ ...comment, id: 2, frameIndex: 4, turn: 2, body: "No blocker", canDelete: true }, comment]
          : [comment],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const onJump = renderComments();

  fireEvent.click(await screen.findByRole("button", { name: /Why not block here\?/ }));
  expect(onJump).toHaveBeenCalledWith(7);
  expect(screen.queryByRole("button", { name: "Delete comment" })).toBeNull();

  fireEvent.change(screen.getByLabelText("Comment on this moment"), { target: { value: "No blocker" } });
  fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
  expect(await screen.findByRole("button", { name: "Delete comment" })).toBeTruthy();
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({ frameIndex: 4, turn: 2, body: "No blocker" });
});

it("keeps the draft and explains a refused comment", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_input, init) =>
      init?.method === "POST"
        ? Response.json({ error: "comment_not_allowed" }, { status: 422 })
        : Response.json({ available: true, replayId: null, comments: [] }),
    ),
  );
  renderComments();
  const field = await screen.findByLabelText<HTMLTextAreaElement>("Comment on this moment");
  fireEvent.change(field, { target: { value: "Blocked words" } });
  fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
  expect((await screen.findByRole("alert")).textContent).toBe("This comment contains words that aren't allowed.");
  expect(field.value).toBe("Blocked words");
});

it("shows nothing when the match has no shared comments", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json({ available: false, replayId: null, comments: [] }));
  vi.stubGlobal("fetch", fetcher);
  renderComments();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
  await fetcher.mock.results[0]!.value;
  expect(screen.queryByLabelText("Comment on this moment")).toBeNull();
});
