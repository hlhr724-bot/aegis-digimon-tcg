import type { CardColor } from "@aegis/shared/schema/enums";

export type CustomSetIdentity = {
  name: string;
  colors: readonly CardColor[];
  iconImageHash?: string | null;
};
