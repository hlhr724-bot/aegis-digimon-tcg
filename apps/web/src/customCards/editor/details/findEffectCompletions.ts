import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { listInsertMarkers } from "@/customCards/editor/details/listInsertMarkers";

type Params = {
  section: CustomTextSection;
  text: string;
  start: number;
  end: number;
  browse?: boolean;
};

type Completions = { start: number; end: number; options: string[] };

const actions = [
  "Gain 1 memory.",
  "Delete 1 of your opponent's Digimon.",
  "Suspend 1 of your opponent's Digimon.",
  "Unsuspend this Digimon.",
  "Trash the top 3 cards of your deck.",
  "Trash the top card of your opponent's security stack.",
  "Return 1 of your opponent's Digimon to the hand.",
  "This Digimon gets +2000 DP for the turn.",
  "1 of your opponent's Digimon gets -2000 DP for the turn.",
  "You may draw 1 card.",
  "Your opponent draws 1 card.",
];
const securityActions = ["Add this card to the hand.", "Play this card without paying the cost."];
const openMarker = /([<＜〈[［【])([^\n<>＜＞〈〉[\]［］【】]*)$/u;
const closedMarker = /^[^\n<>＜＞〈〉[\]［］【】]*([>＞〉\]］】])/u;

function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/[-\s]+/g, " ")
    .trimStart();
}

function getName(option: string): string {
  return normalize(option.replace(/^[＜[]|[＞\]]$/gu, ""));
}

function filterOptions({ options, query, partial }: { options: string[]; query: string; partial?: boolean }): string[] {
  const draw = /^draw ([1-5])$/.exec(query);
  if (draw && options.includes("＜Draw 1＞")) {
    return [`＜Draw ${draw[1]}＞`];
  }
  const matches: string[] = [];
  const others: string[] = [];
  for (const option of options) {
    const name = getName(option);
    if (name.startsWith(query)) {
      matches.push(option);
    } else if (partial && name.includes(query)) {
      others.push(option);
    }
  }
  return [...matches, ...others];
}

export function findEffectCompletions({ section, text, start, end, browse }: Params): Completions | undefined {
  if (!browse && start !== end) {
    return;
  }
  const { common, more } = listInsertMarkers(section);
  const markers = [...common, ...more];
  const before = text.slice(0, start);
  const marker = start === end && openMarker.exec(before);
  if (marker) {
    const timing = "[［【".includes(marker[1]!);
    const choices = markers.filter((option) => option.startsWith("[") === timing);
    if (!timing && /\]\s*$/.test(before.slice(0, marker.index))) {
      choices.sort((a, b) => Number(b.startsWith("＜Draw ")) - Number(a.startsWith("＜Draw ")));
    }
    const options = filterOptions({
      options: choices,
      query: normalize(marker[2]!),
      partial: true,
    });
    if (options.length) {
      const closing = closedMarker.exec(text.slice(end));
      const suffix = closing && "]］】".includes(closing[1]!) === timing ? closing[0] : "";
      return { start: marker.index, end: end + suffix.length, options };
    }
  }
  const all = [...markers, ...(section === CustomTextSection.SECURITY.value ? securityActions : []), ...actions];
  if (start === end && !marker) {
    const fragment = /[\p{L}\d'’+ -]+$/u.exec(before.slice(-64))?.[0] ?? "";
    for (const word of fragment.matchAll(/\S+/g)) {
      const prefix = fragment.slice(word.index);
      const query = normalize(prefix);
      if (query.trim().length < 2) {
        continue;
      }
      const options = filterOptions({ options: all, query });
      if (options.length) {
        return { start: start - prefix.length, end, options };
      }
    }
  }
  return browse ? { start, end, options: all } : undefined;
}
