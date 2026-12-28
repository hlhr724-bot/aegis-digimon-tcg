type FindFieldSlotParams = {
  zone: Element;
  x: number;
  y: number;
};

export function findFieldSlot({ zone, x, y }: FindFieldSlotParams): string | null | undefined {
  const row = zone.closest('[data-drop="battle-you"]');
  const digimon = [...(row?.querySelectorAll<HTMLElement>("[data-field-digimon]") ?? [])];
  let nearestIndex = -1;
  let nearestDistance = Infinity;
  let isAfterNearest = false;
  digimon.forEach((element, index) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const offsetX = x - (left + width / 2);
    const distance = Math.hypot(offsetX, y - (top + height / 2));
    if (distance < nearestDistance) {
      nearestIndex = index;
      nearestDistance = distance;
      isAfterNearest = offsetX >= 0;
    }
  });
  if (nearestIndex < 0) {
    return undefined;
  }
  return digimon[nearestIndex + (isAfterNearest ? 1 : 0)]?.dataset.id ?? null;
}
