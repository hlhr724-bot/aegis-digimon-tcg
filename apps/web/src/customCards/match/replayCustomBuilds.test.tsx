// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MatchReplay } from "@aegis/shared";
import { ReplayCustomBuilds } from "@/customCards/match/ReplayCustomBuilds";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ReplayViewer } from "@/replays/ReplayViewer";

vi.mock("@/replays/ReplayPlayer", () => ({ ReplayPlayer: () => <p>Player</p> }));

beforeEach(() => localStorage.setItem("aegis.locale", "en"));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("holds a replay until every set in it has loaded", async () => {
  stubCustomCardsFetch({ "/builds/71": createCustomBuildPayload({ build: 71 }) });
  render(
    <I18nProvider>
      <ReplayCustomBuilds customBuild="K7M4Q2XP:71,BBBBBBBB:72" onClose={() => undefined}>
        <p>Replay</p>
      </ReplayCustomBuilds>
    </I18nProvider>,
  );
  expect(screen.queryByText("Replay")).toBeNull();
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.queryByText("Replay")).toBeNull();
  stubCustomCardsFetch({ "/builds/72": createCustomBuildPayload({ setId: "BBBBBBBB", build: 72 }) });
  fireEvent.click(retry);
  expect(await screen.findByText("Replay")).toBeTruthy();
});

it.each([
  ["K7M4Q2XP:73", false],
  ["", true],
])("opens a replay with build %j right away: %s", async (customBuild, opensAtOnce) => {
  stubCustomCardsFetch({ "/builds/73": createCustomBuildPayload({ build: 73 }) });
  const replay = { id: "replay", frames: [{ atMs: 0, events: [], state: { customBuild } }] } as unknown as MatchReplay;
  render(
    <I18nProvider>
      <ReplayViewer replay={replay} onClose={() => undefined} />
    </I18nProvider>,
  );
  expect(screen.queryByText("Player") !== null).toBe(opensAtOnce);
  expect(await screen.findByText("Player")).toBeTruthy();
});
