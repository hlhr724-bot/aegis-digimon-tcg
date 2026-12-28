import type { EvoCost } from "#shared/cards/types";
import type { PackRarity } from "#shared/packOpening/PackRarity";
import type { CardColor, CardKind } from "#shared/schema/enums";

export interface CustomCardFacts {
  name: string;
  kind: CardKind;
  colors: CardColor[];
  level?: number;
  playCost?: number;
  dp?: number;
  overflowMemory?: number;
  evoCosts: EvoCost[];
  form?: string;
  secondForm?: string;
  attributes: string[];
  types: string[];
  effectText?: string;
  inheritedEffectText?: string;
  securityEffectText?: string;
  optionName?: string;
  optionEffectText?: string;
  optionColors?: CardColor[];
  rarity?: PackRarity;
  maxCountInDeck?: number;
}
