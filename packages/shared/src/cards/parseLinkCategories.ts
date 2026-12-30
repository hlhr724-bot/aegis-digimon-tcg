import { type LinkCategory, parseLinkCategory } from "#shared/cards/parseLinkCategory";

const requirementBody = /^\[Link\]\s*(.*?)\s*:/i;
const alternativeBreak = /\s+or\s+(?=\[|Lv\.)/i;
const nameBreak = /(?<=\])\s*\/\s*(?=\[)/;
const sharedCategory = /\]([^\]]*)$/;

export function parseLinkCategories(requirement: string): LinkCategory[] | undefined {
  const body = requirementBody.exec(requirement)?.[1];
  if (body === undefined) {
    return undefined;
  }
  const categories = body.split(alternativeBreak).flatMap((alternative) => {
    const names = alternative.split(nameBreak);
    const category = sharedCategory.exec(alternative)?.[1] ?? "";
    return names.map((name, index) =>
      parseLinkCategory(`[Link] ${index === names.length - 1 ? name : `${name}${category}`}:`),
    );
  });
  return categories.every((category) => category !== undefined) ? categories : undefined;
}
