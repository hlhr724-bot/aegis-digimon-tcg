type Params = { setId: string; cardNumber: number; artImageHash: string };

export function getDraftCropKey({ setId, cardNumber, artImageHash }: Params): string {
  return [setId, cardNumber, artImageHash].join(".");
}
