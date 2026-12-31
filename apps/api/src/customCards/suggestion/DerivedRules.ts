export interface DerivedNumber {
  plus: readonly number[];
  minus?: readonly number[];
  offset?: number;
}

export type DerivedRule = DerivedNumber & ({ field: string; value: number } | { slot: number });

export interface DerivedRules {
  unwritten?: readonly number[];
  rules: readonly DerivedRule[];
}
