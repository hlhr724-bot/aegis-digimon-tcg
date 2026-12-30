import { expect, it } from "vitest";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getCustomMatchStartMode } from "@/customCards/play/getCustomMatchStartMode";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";

const rows: [CustomPlayMode, CustomMatchRequest["room"], string][] = [
  ["queue", undefined, "casual"],
  ["bot", undefined, "bot"],
  ["private_automatic", undefined, "private_host"],
  ["private_manual", { code: "ABC234", host: true }, "private_host"],
  ["private_manual", { code: "ABC234", host: false }, "private_guest"],
];

it.each(rows)("starts %s with room %o as %s", (mode, room, startMode) => {
  const deck = { name: "Tide", mainDeck: [], eggDeck: [] };
  expect(getCustomMatchStartMode({ customBuild: { setId: "K7M4Q2XP", build: 3 }, mode, deck, room })).toBe(startMode);
});
