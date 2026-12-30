import type { CustomCardFactsProblemCode } from "#shared/customCards/CustomCardFactsProblemCode";

export interface CustomCardFactsProblem {
  path: (string | number)[];
  code: CustomCardFactsProblemCode;
}
