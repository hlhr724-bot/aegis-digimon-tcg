import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";

export interface CustomCardReference extends CustomBuildReference {
  cardNumber: number;
}
