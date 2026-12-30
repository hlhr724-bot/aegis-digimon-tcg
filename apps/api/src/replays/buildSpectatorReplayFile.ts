import { REPLAY_FORMAT_VERSION, type MatchReplay } from "@aegis/shared/replays";
import { encodeReplayFrames } from "@aegis/shared/replays/encodeReplayFrames";
import { SPECTATOR_REPLAY_SEAT } from "@aegis/shared/replays/spectatorReplaySeat";
import type { ParticipantReplayFile } from "#api/replays/recording";
import type { ReplayDecision } from "@aegis/shared/replays/ReplayDecision";
import { replayDecisionSeat } from "@aegis/shared/replays/replayDecisionSeat";

type BuildSpectatorReplayFileParams = {
  replay: MatchReplay;
  hiddenIdentities: readonly boolean[];
  sharedDeckSeats?: readonly boolean[];
};

export function buildSpectatorReplayFile({
  replay,
  hiddenIdentities,
  sharedDeckSeats = [],
}: BuildSpectatorReplayFileParams): ParticipantReplayFile {
  const closedSeat = (seat: number) => hiddenIdentities[seat] === true || sharedDeckSeats[seat] !== true;
  const players = replay.players.map((name, seat) => (hiddenIdentities[seat] ? `Player ${seat + 1}` : name)) as [
    string,
    string,
  ];
  const { hiddenCards, ...visibleReplay } = replay;
  const visibleHandSeats = ([0, 1] as const).filter((seat) => !closedSeat(seat));
  const copy: MatchReplay = {
    ...visibleReplay,
    ...(hiddenCards && visibleHandSeats.length === 2 ? { hiddenCards } : {}),
    viewerSeat: SPECTATOR_REPLAY_SEAT,
    visibleHandSeats,
    players,
    ...(replay.decks
      ? { decks: replay.decks.map((deck, seat) => (closedSeat(seat) ? null : deck)) as MatchReplay["decks"] }
      : {}),
    ...(replay.deckIcons
      ? {
          deckIcons: replay.deckIcons.map((icon, seat) => (closedSeat(seat) ? null : icon)) as MatchReplay["deckIcons"],
        }
      : {}),
    frames: replay.frames.map(({ decisions, ...frame }) => ({
      ...frame,
      ...openSeatDecisions(decisions, closedSeat),
      state: {
        ...frame.state,
        players: frame.state.players.map((player) => ({
          ...player,
          ...(closedSeat(player.seat) ? { hand: [] } : {}),
          spectatorNamesJson: "[]",
          manualInspectionJson: "[]",
          ...(hiddenIdentities[player.seat] ? { displayName: players[player.seat]!, avatarId: "", avatarUrl: "" } : {}),
        })),
      },
      events: frame.events.filter((event) => event.kind !== "finalReveal"),
    })) as unknown as MatchReplay["frames"],
  };
  const {
    decks: _decks,
    hiddenCards: _hiddenCards,
    frames: _frames,
    format: _format,
    version: _version,
    viewerSeat: _viewerSeat,
    visibleHandSeats: _visibleHandSeats,
    ...summary
  } = copy;
  return {
    summary,
    json: JSON.stringify({ ...copy, version: REPLAY_FORMAT_VERSION, frames: encodeReplayFrames(copy.frames) }),
  };
}

function openSeatDecisions(
  decisions: readonly ReplayDecision[] | undefined,
  closedSeat: (seat: number) => boolean,
): { decisions?: ReplayDecision[] } {
  const open = decisions?.filter((decision) => !closedSeat(replayDecisionSeat(decision))) ?? [];
  return open.length > 0 ? { decisions: open } : {};
}
