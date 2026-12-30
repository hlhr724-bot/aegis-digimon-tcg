import type { ReactNode } from "react";
import "@/customCards/components/customCardTile.css";

type Props = { children: ReactNode };

export function CustomCardGrid({ children }: Props) {
  return <div className="cc-card-grid">{children}</div>;
}
