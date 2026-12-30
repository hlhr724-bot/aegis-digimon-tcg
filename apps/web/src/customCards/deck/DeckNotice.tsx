import { useEffect } from "react";
import { Icons } from "@/design/icons";

type Props = { message: string; onDismiss: () => void };

const SHOWN_MS = 4000;

export function DeckNotice({ message, onDismiss }: Props) {
  useEffect(() => {
    const timeoutId = window.setTimeout(onDismiss, SHOWN_MS);
    return () => window.clearTimeout(timeoutId);
  }, [onDismiss, message]);
  return (
    <p className="cc-deck-notice" role="status">
      <Icons.CircleAlert size={18} />
      <span>{message}</span>
    </p>
  );
}
