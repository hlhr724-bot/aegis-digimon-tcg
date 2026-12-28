type GetDroppedFieldOrderParams = {
  digimonIds: readonly string[];
  permanentId: string;
  beforeDigimonId: string | null;
};

export function getDroppedFieldOrder({
  digimonIds,
  permanentId,
  beforeDigimonId,
}: GetDroppedFieldOrderParams): string[] | undefined {
  const index = digimonIds.indexOf(permanentId);
  const ids = digimonIds.filter((id) => id !== permanentId);
  const target = beforeDigimonId === null ? ids.length : ids.indexOf(beforeDigimonId);
  if (index < 0 || target < 0 || target === index) {
    return undefined;
  }
  ids.splice(target, 0, permanentId);
  return ids;
}
