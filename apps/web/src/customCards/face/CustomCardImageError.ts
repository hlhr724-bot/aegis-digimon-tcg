import type { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";

export class CustomCardImageError extends Error {
  readonly reason: CustomCardImageProblem;

  constructor(reason: CustomCardImageProblem) {
    super(reason);
    this.reason = reason;
  }
}
