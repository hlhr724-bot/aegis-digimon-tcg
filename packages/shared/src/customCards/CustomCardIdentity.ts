import type { CustomCardReference } from "#shared/customCards/CustomCardReference";
import type { HalfScriptedSentences } from "#shared/customCards/HalfScriptedSentences";

export interface CustomCardIdentity extends CustomCardReference, HalfScriptedSentences {
  setCode: string;
  creatorName?: string;
  isScripted: boolean;
  faceImageHash: string;
}
