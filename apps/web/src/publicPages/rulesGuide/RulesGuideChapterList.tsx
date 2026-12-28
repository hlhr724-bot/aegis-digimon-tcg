import { rulesChapters, type RulesChapterId } from "@/learn/rules/rulesChapters";
import { getRulesGuidePath } from "@/publicPages/rulesGuide/getRulesGuidePath";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { rulesGuidePages } from "@/publicPages/rulesGuide/rulesGuidePages";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";

type Params = { locale: RulesGuideLocale; currentId?: RulesChapterId };

export function RulesGuideChapterList({ locale, currentId }: Params) {
  return (
    <section aria-labelledby="chapters">
      <h2 id="chapters">{rulesGuideText[locale].chapters}</h2>
      <ol className="deck-list">
        {rulesChapters.map(({ id }) => (
          <li key={id}>
            <a href={getRulesGuidePath({ locale, chapterId: id })} aria-current={id === currentId ? "page" : undefined}>
              {rulesGuidePages[id][locale].title}
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
