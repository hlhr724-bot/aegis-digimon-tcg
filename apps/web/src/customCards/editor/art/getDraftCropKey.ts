type Params = { setId: string; cardNumber: number; artImageHash: string; updatedAt: number };

export function getDraftCropKey({ setId, cardNumber, artImageHash, updatedAt }: Params): string {
  return [setId, cardNumber, artImageHash, updatedAt].join(".");
}
