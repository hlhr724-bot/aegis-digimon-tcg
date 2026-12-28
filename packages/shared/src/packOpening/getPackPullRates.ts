type Params = {
  setId: string;
};

export interface PackPullRates {
  superRare: number;
  ultimateRare: number;
  secretRare: number;
  alternateArt: number;
}

export function getPackPullRates({ setId }: Params): PackPullRates {
  const extraSet = /^EX(\d+)$/.exec(setId);
  const boosterSet = /^BT(\d+)$/.exec(setId);
  const hasUltimateRare =
    (boosterSet !== null && Number(boosterSet[1]) >= 25) || (extraSet !== null && Number(extraSet[1]) >= 12);
  let alternateArtsPerBox = 1.5;
  let superRaresPerBox = 7;
  let secretRaresPerBox = 0.5;

  if (extraSet) {
    superRaresPerBox = 6;
    alternateArtsPerBox = Number(extraSet[1]) <= 6 ? 3 : 2.5;
  }
  if (setId === "RB1") {
    alternateArtsPerBox = 2;
    superRaresPerBox = 2;
    secretRaresPerBox = 1;
  }

  return {
    alternateArt: alternateArtsPerBox / 24,
    superRare: superRaresPerBox / 24,
    ultimateRare: hasUltimateRare ? 2 / 24 : 0,
    secretRare: secretRaresPerBox / 24,
  };
}
