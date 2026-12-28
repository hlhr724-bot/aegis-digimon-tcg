export type BoosterPackLayout = {
  common: number;
  uncommon: number;
  rare: number;
};

export type BoosterBoxModel = {
  packsPerBox: number;
  layout: BoosterPackLayout;
  superRare: number;
  ultimateRare: number;
  secretRare: number;
  alternateArt: number;
  hasSharedPremiumSlot: boolean;
  label: string;
  limitation: string;
  sourceUrls: readonly string[];
};
