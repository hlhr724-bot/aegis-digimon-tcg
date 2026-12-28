import { useEffect, useState } from "react";
import { useFieldOrder } from "@/game/fieldOrder/useFieldOrder";
import { useFieldOrderTip } from "@/game/fieldOrder/useFieldOrderTip";
import "@/game/fieldOrder/fieldOrderHint.css";

const LEARNED_KEY = "aegis.field-order.learned";

function readLearned(): boolean {
  try {
    return localStorage.getItem(LEARNED_KEY) === "true";
  } catch {
    return false;
  }
}

function rememberLearned(): void {
  try {
    localStorage.setItem(LEARNED_KEY, "true");
  } catch {
    return;
  }
}

export function FieldOrderHint({ matchId }: { matchId: string }) {
  const tip = useFieldOrderTip();
  const [learned, setLearned] = useState(readLearned);
  const hasReordered = useFieldOrder(matchId).length > 0;
  function learn() {
    setLearned(true);
    rememberLearned();
  }
  useEffect(() => {
    if (hasReordered) {
      learn();
    }
  }, [hasReordered]);
  if (learned || hasReordered) {
    return null;
  }
  return (
    <button type="button" className="game-hand-hint field-order-hint" onClick={learn}>
      {tip}
    </button>
  );
}
