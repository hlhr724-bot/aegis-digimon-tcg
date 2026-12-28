import type { CustomCardReference } from "#shared/customCards/CustomCardReference";

export interface CustomCardIdentity extends CustomCardReference {
  setCode: string;
  isScripted: boolean;
  faceImageHash: string;
}
