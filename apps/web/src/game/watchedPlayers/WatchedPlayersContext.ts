import { createContext } from "react";
import type { Side } from "@/game/side";

export const WatchedPlayersContext = createContext<Readonly<Record<Side, string>> | undefined>(undefined);
