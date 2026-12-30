import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import { listHalfScriptedCounts } from "@/customCards/components/listHalfScriptedCounts";
import { ArtStatus } from "@/customCards/editor/art/ArtStatus";
import type { CardArt } from "@/customCards/editor/art/CardArt";
import type { CardCheck } from "@/customCards/editor/check/CardCheck";
import { CheckState } from "@/customCards/editor/check/CheckState";
import { EditorStep } from "@/customCards/editor/draft/EditorStep";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { getCustomCardOverflowKey } from "@/customCards/face/getCustomCardOverflowKey";

type Params = {
  hasFactsProblem: boolean;
  art: CardArt;
  hasNoArtMode: boolean;
  overflows: readonly CustomCardTextBlock[];
  status: ScriptStatus;
  sentences: HalfScriptedSentences;
};

function checkArt({ art, hasNoArtMode }: Pick<Params, "art" | "hasNoArtMode">): CardCheck {
  const check = { titleKey: "customCards.editor.check.art", step: EditorStep.ART.value } as const;
  if (art.status === ArtStatus.EMPTY.value || hasNoArtMode) {
    return { ...check, state: CheckState.DONE.value, bodyKeys: ["customCards.editor.check.noArt"] };
  }
  if (art.error !== undefined && art.hash === null) {
    return { ...check, state: CheckState.PROBLEM.value, bodyKeys: ["customCards.editor.check.artProblem"] };
  }
  return art.status === ArtStatus.ACCEPTED.value
    ? { ...check, state: CheckState.DONE.value, bodyKeys: ["customCards.editor.check.artAccepted"] }
    : { ...check, state: CheckState.TODO.value, bodyKeys: ["customCards.editor.check.artWaiting"] };
}

const SCRIPT_CHECKS: Record<ScriptStatus, readonly Omit<CardCheck, "step">[]> = {
  noText: [
    {
      titleKey: "customCards.editor.check.script",
      state: CheckState.DONE.value,
      bodyKeys: ["customCards.editor.check.noScriptNeeded"],
    },
  ],
  automatic: [
    {
      titleKey: "customCards.editor.check.script",
      state: CheckState.DONE.value,
      bodyKeys: ["customCards.editor.check.scriptValid"],
    },
    {
      titleKey: "customCards.editor.check.match",
      state: CheckState.DONE.value,
      bodyKeys: ["customCards.editor.check.confirmed"],
    },
  ],
  unconfirmed: [
    {
      titleKey: "customCards.editor.check.script",
      state: CheckState.DONE.value,
      bodyKeys: ["customCards.editor.check.scriptValid"],
    },
    {
      titleKey: "customCards.editor.confirm.action",
      state: CheckState.TODO.value,
      bodyKeys: ["customCards.editor.check.unconfirmed"],
    },
  ],
  invalid: [
    {
      titleKey: "customCards.editor.check.script",
      state: CheckState.PROBLEM.value,
      bodyKeys: ["customCards.editor.check.scriptInvalid"],
    },
  ],
  manual: [
    {
      titleKey: "customCards.editor.check.script",
      state: CheckState.TODO.value,
      bodyKeys: ["customCards.editor.manual.cost"],
    },
  ],
};

export function listCardChecks({
  hasFactsProblem,
  art,
  hasNoArtMode,
  overflows,
  status,
  sentences,
}: Params): CardCheck[] {
  return [
    {
      titleKey: "customCards.editor.check.details",
      state: (hasFactsProblem ? CheckState.PROBLEM : CheckState.DONE).value,
      bodyKeys: [
        hasFactsProblem ? "customCards.editor.check.detailsProblem" : "customCards.editor.check.detailsComplete",
      ],
      step: EditorStep.DETAILS.value,
    },
    checkArt({ art, hasNoArtMode }),
    {
      titleKey: "customCards.editor.check.fit",
      state: (overflows.length > 0 ? CheckState.PROBLEM : CheckState.DONE).value,
      bodyKeys: overflows.length > 0 ? overflows.map(getCustomCardOverflowKey) : ["customCards.editor.check.fits"],
      step: EditorStep.DETAILS.value,
    },
    ...SCRIPT_CHECKS[status].map((check) => ({
      ...check,
      ...(check.titleKey === "customCards.editor.check.script" && { counts: listHalfScriptedCounts(sentences) }),
      step: EditorStep.EFFECTS.value,
    })),
  ];
}
