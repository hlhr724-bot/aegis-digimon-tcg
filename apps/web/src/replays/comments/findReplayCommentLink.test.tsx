import { afterEach, expect, it, vi } from "vitest";
import { findReplayCommentLink } from "@/replays/comments/findReplayCommentLink";

const MATCH_ID = "00000000-0000-4000-8000-000000000042";
const REPLAY_ID = "11111111-1111-4111-8111-111111111111";

afterEach(() => vi.unstubAllGlobals());

it("opens the reader's replay at the commented moment", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => Response.json({ available: true, replayId: REPLAY_ID, comments: [] })),
  );
  expect(await findReplayCommentLink({ matchId: MATCH_ID, frameIndex: 7 })).toMatch(
    new RegExp(`/replays/${REPLAY_ID}\\?at=8$`),
  );
});

it("falls back to the match link, which opens a copy kept on this device", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => Response.json({ available: true, replayId: null, comments: [] })),
  );
  expect(await findReplayCommentLink({ matchId: MATCH_ID, frameIndex: 0 })).toMatch(
    new RegExp(`/replays/${MATCH_ID}\\?at=1$`),
  );
});
