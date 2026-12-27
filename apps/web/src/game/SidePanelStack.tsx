/* The reference client's timed side panel: a titled navy card listing what just
   moved, with a bar that drains over the time it has left.

   One panel, not a column: the presentation queue decides which moment a slot is
   showing (narration.ts), and this file draws it. The name is kept because the
   frame is the same thing it always was. The panel contents come from
   ./sidePanels. */

import { type SidePanel } from "./sidePanels";
import { CardMoveStrip } from "@/game/CardMoveStrip";

export function SidePanelStack({
  panel,
  remainingMs,
  held = false,
  onDismiss,
}: {
  panel: SidePanel;
  /** What is left of the item's reading time, which is what the border erodes over. */
  remainingMs: number;
  /** The clock is stopped (a decision is waiting), so the eroding border pauses with it. */
  held?: boolean;
  onDismiss: (id: string) => void;
}) {
  return (
    // Deliberately not a live region: the opponent action feed already narrates
    // these moments, and a second status would announce every card twice.
    <div className="side-panel-stack" data-held={held || undefined} data-testid="side-panel-stack">
      <CardMoveStrip panel={panel} remainingMs={remainingMs} onDismiss={onDismiss} />
    </div>
  );
}
