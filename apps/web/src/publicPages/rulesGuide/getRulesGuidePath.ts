import type { RulesChapterId } from "@/learn/rules/rulesChapters";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { rulesGuidePages } from "@/publicPages/rulesGuide/rulesGuidePages";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";

type Params = { locale: RulesGuideLocale; chapterId?: RulesChapterId };

export function getRulesGuidePath({ locale, chapterId }: Params): string {
  const { basePath } = rulesGuideText[locale];
  return chapterId ? `${basePath}${rulesGuidePages[chapterId][locale].slug}/` : basePath;
}
