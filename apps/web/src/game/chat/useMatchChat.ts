import { useCallback, useEffect, useRef, useState } from "react";
import { CHAT_CHANNEL, CHAT_COOLDOWN_MS, type ChatBroadcast, type ChatMessage, type Seat } from "@aegis/shared";
import { playSound } from "../../design/sound";
import type { AegisRoom } from "../../net/client";
import { isChatSoundEnabled } from "./chatSound";
import { isMatchChatEnabled } from "@/game/chat/matchChatEnabled/isMatchChatEnabled";
import { useLiveReplayAnnotations, type LiveReplayAnnotations } from "@/replays/annotations/useLiveReplayAnnotations";
import { CHAT_REFUSAL_CHANNEL, type ChatRefusal } from "@aegis/shared/chat/ChatRefusal";
import { ChatRefusalReason } from "@aegis/shared/chat/ChatRefusalReason";
import type { ChatReportStatus } from "@aegis/shared/chat/ChatReportStatus";
import { CHAT_REPORT_CHANNEL, type ChatReportUpdate } from "@aegis/shared/chat/ChatReportUpdate";

const HISTORY_LIMIT = 50;
/** Network jitter can bring two sends closer together on the server than they left the client. */
const COOLDOWN_MARGIN_MS = 250;

export interface ChatEntry extends ChatBroadcast {
  id: number;
  /** Sent by this client: the viewer's seat, or this spectator's own session. */
  own: boolean;
}

export interface MatchChat {
  roomId?: string;
  /** Oldest first, without whatever the viewer has muted. */
  entries: readonly ChatEntry[];
  /** The newest player message from each seat, for the speech bubbles. */
  latest: Partial<Record<Seat, ChatEntry>>;
  sharedWithSpectators?: boolean;
  mutedOpponent: boolean;
  setMutedOpponent: (muted: boolean) => void;
  mutedSpectators: boolean;
  setMutedSpectators: (muted: boolean) => void;
  /** Absent while there is no open room to send through. */
  send: ((message: ChatMessage) => void) | undefined;
  /** True while the server would drop a new message from this sender. */
  coolingDown: boolean;
  refusal?: ChatRefusal;
  replayAnnotations?: LiveReplayAnnotations;
  reportStatus?: ChatReportStatus;
  reportOpponent?: () => void;
}

/**
 * Listens on the chat channel of `room`. Messages are shown only after the server echoes
 * them, so a message the server dropped never appears as sent.
 */
export function useMatchChat({
  room,
  viewerSeat,
  spectating,
  signedIn,
  sharedWithSpectators = false,
}: {
  room: AegisRoom | undefined;
  viewerSeat: Seat;
  spectating: boolean;
  signedIn: boolean;
  sharedWithSpectators?: boolean;
}): MatchChat {
  const [entries, setEntries] = useState<readonly ChatEntry[]>([]);
  const [mutedOpponent, setMutedOpponent] = useState(false);
  const [mutedSpectators, setMutedSpectators] = useState(false);
  const [coolingDown, setCoolingDown] = useState(false);
  const [reportStatus, setReportStatus] = useState<ChatReportStatus>();
  const [refusal, setRefusal] = useState<ChatRefusal>();
  const nextIdRef = useRef(0);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!room) return;
    return room.onMessage<ChatBroadcast>(CHAT_CHANNEL, (broadcast) => {
      const { sender } = broadcast;
      const own =
        sender.kind === "player" ? !spectating && sender.seat === viewerSeat : sender.sessionId === room.sessionId;
      const entry = { ...broadcast, id: nextIdRef.current++, own };
      setEntries((previous) => [...previous.slice(1 - HISTORY_LIMIT), entry]);
      if (own && broadcast.message.kind === "text") {
        setRefusal(undefined);
      }
      const viewer = { viewerSeat, spectating, sharedWithSpectators, mutedOpponent, mutedSpectators };
      if (!own && isMatchChatEnabled() && isChatSoundEnabled() && isEntryShown({ entry, viewer })) {
        playSound("prompt");
      }
    });
  }, [room, viewerSeat, spectating, sharedWithSpectators, mutedOpponent, mutedSpectators]);

  useEffect(() => {
    setRefusal(undefined);
    return room?.onMessage<ChatRefusal>(CHAT_REFUSAL_CHANNEL, setRefusal);
  }, [room]);

  useEffect(() => {
    setReportStatus(undefined);
    if (!room) {
      return;
    }
    return room.onMessage<ChatReportUpdate>(CHAT_REPORT_CHANNEL, ({ status }) => setReportStatus(status));
  }, [room]);

  const reportOpponent = useCallback(() => {
    if (room?.connection?.isOpen) {
      room.send(CHAT_REPORT_CHANNEL);
    }
  }, [room]);

  useEffect(() => () => clearTimeout(cooldownTimerRef.current), []);

  const send = useCallback(
    (message: ChatMessage) => {
      if (!room?.connection?.isOpen || cooldownTimerRef.current !== undefined) return;
      room.send(CHAT_CHANNEL, message);
      setCoolingDown(true);
      cooldownTimerRef.current = setTimeout(() => {
        cooldownTimerRef.current = undefined;
        setCoolingDown(false);
      }, CHAT_COOLDOWN_MS + COOLDOWN_MARGIN_MS);
    },
    [room],
  );

  const replayAnnotations = useLiveReplayAnnotations({ room });
  const viewer = { viewerSeat, spectating, sharedWithSpectators, mutedOpponent, mutedSpectators };
  const shown = entries.filter((entry) => isEntryShown({ entry, viewer }));
  const latest: Partial<Record<Seat, ChatEntry>> = {};
  for (const entry of shown) if (entry.sender.kind === "player") latest[entry.sender.seat] = entry;

  return {
    roomId: room?.roomId,
    entries: shown,
    latest,
    sharedWithSpectators,
    mutedOpponent,
    setMutedOpponent,
    mutedSpectators,
    setMutedSpectators,
    send: room ? send : undefined,
    coolingDown,
    refusal: signedIn ? refusal : { reason: ChatRefusalReason.SIGN_IN_REQUIRED.value },
    replayAnnotations,
    reportStatus,
    reportOpponent: reportStatus ? reportOpponent : undefined,
  };
}

type ChatViewer = {
  viewerSeat: Seat;
  spectating: boolean;
  sharedWithSpectators: boolean;
  mutedOpponent: boolean;
  mutedSpectators: boolean;
};

type IsEntryShownParams = {
  entry: Pick<ChatEntry, "own" | "sender">;
  viewer: ChatViewer;
};

function isEntryShown({ entry, viewer }: IsEntryShownParams): boolean {
  if (!viewer.sharedWithSpectators && (entry.sender.kind === "spectator") !== viewer.spectating) {
    return false;
  }
  if (entry.own) {
    return true;
  }
  if (entry.sender.kind === "spectator") {
    return !viewer.mutedSpectators;
  }
  return !(viewer.mutedOpponent && !viewer.spectating && entry.sender.seat !== viewer.viewerSeat);
}
