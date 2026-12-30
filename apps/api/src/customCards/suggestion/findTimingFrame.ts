import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { readPrintedTiming } from "@aegis/shared/customCards/readPrintedTiming";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";
import { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

type Params = { index: SuggestionIndex; section: CustomTextSection; timing: string };

export function findTimingFrame({ index, section, timing }: Params): TimingFrame | undefined {
  const learned = index.timingFrames.get(timing);
  if (learned) {
    return learned.effects.length ? learned : undefined;
  }
  if (section === CustomTextSection.SECURITY.value || section === CustomTextSection.OPTION.value) {
    return undefined;
  }
  const printed = readPrintedTiming(timing.slice(timing.indexOf(":") + 1));
  if (!printed) {
    return undefined;
  }
  const { triggers, frequency } = printed;
  return {
    group: TimingGroup.TRIGGERED.value,
    effects: triggers.map((trigger) => ({
      trigger,
      ...(frequency && { frequency }),
      ...(frequency && triggers.length > 1 && { sharedUseKey: "ir-shared-0" }),
      ...(section === CustomTextSection.LINK.value && { isLinked: true }),
    })),
  };
}
