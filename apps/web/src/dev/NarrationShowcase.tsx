import { DESKTOP_NOTICE_QUERY, useMediaQuery } from "@/design/useMediaQuery";
import { noop } from "@/dev/boardShowcaseFixtures";
import type { NarrationItem } from "@/game/narration";
import { NarrationStack } from "@/game/NarrationStack";
import type { MatchNotice } from "@/game/notices";
import { Side } from "@/game/side";
import type { SidePanel } from "@/game/sidePanels";

const OWNER_NAMES = { [Side.Viewer]: "Tai", [Side.Opponent]: "Matt" };

type Props = {
  panels?: readonly SidePanel[];
  notices?: readonly MatchNotice[];
};

export function NarrationShowcase({ panels = [], notices = [] }: Props) {
  const compact = !useMediaQuery(DESKTOP_NOTICE_QUERY);
  const rejection = notices.find((notice) => notice.body.variant === "rejection") ?? null;
  const timeWarning = notices.find((notice) => notice.body.variant === "timeWarning") ?? null;
  const items: NarrationItem[] = [
    ...panels.map((panel) => ({
      id: panel.id,
      side: panel.side,
      batchId: panel.id,
      createdAt: panel.createdAt,
      panel,
    })),
    ...notices
      .filter((notice) => notice !== rejection && notice !== timeWarning)
      .map((notice) => ({
        id: notice.id,
        side: notice.side,
        batchId: notice.id,
        createdAt: notice.createdAt,
        notice,
      })),
  ];
  return (
    <NarrationStack
      narration={new Map(items.map((item) => [item.id, item]))}
      ownerNames={OWNER_NAMES}
      rejection={rejection}
      timeWarning={{ notice: timeWarning, dismiss: noop }}
      nowMs={(panels[0] ?? notices[0])?.createdAt}
      compact={compact}
      onAdvance={noop}
      onDismissRejection={noop}
      onHold={noop}
    />
  );
}
