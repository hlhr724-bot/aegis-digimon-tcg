import { getKeywordName } from "@/game/getKeywordName";
import { KEYWORD_GLOSSARY } from "@/game/keywordGlossary";
import { getOfficialRuleUrl } from "@/learn/rules/getOfficialRuleUrl";
import { getRulesGuideChapters } from "@/learn/rules/getRulesGuideChapters";
import { getRulesGuideLabels } from "@/learn/rules/getRulesGuideLabels";
import { rulesChapters, type RulesChapterId } from "@/learn/rules/rulesChapters";
import { getRulesGuidePath } from "@/publicPages/rulesGuide/getRulesGuidePath";
import { RulesGuideChapterList } from "@/publicPages/rulesGuide/RulesGuideChapterList";
import { RulesGuideDocument } from "@/publicPages/rulesGuide/RulesGuideDocument";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { rulesGuidePages } from "@/publicPages/rulesGuide/rulesGuidePages";
import { RulesGuidePlayPrompt } from "@/publicPages/rulesGuide/RulesGuidePlayPrompt";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";
import { summarizeRule } from "@/publicPages/rulesGuide/summarizeRule";

type Params = { locale: RulesGuideLocale; chapterId: RulesChapterId };

export function RulesGuideChapterPage({ locale, chapterId }: Params) {
  const text = rulesGuideText[locale];
  const labels = getRulesGuideLabels(locale);
  const index = rulesChapters.findIndex((chapter) => chapter.id === chapterId);
  const chapter = getRulesGuideChapters(locale)[index]!;
  const previous = rulesChapters[index - 1];
  const next = rulesChapters[index + 1];
  const { title } = rulesGuidePages[chapterId][locale];
  return (
    <RulesGuideDocument
      locale={locale}
      chapterId={chapterId}
      title={title}
      description={summarizeRule(chapter.topics[0]!.body)}
    >
      <h1>{title}</h1>
      <p className="lede">{chapter.title}</p>
      {chapter.topics.map((topic) => (
        <section key={topic.id} id={topic.id}>
          <h2>{topic.title}</h2>
          <p>{topic.body}</p>
          <small>
            <a href={getOfficialRuleUrl(topic.rule)}>
              {labels.rule} {topic.rule}
            </a>
          </small>
        </section>
      ))}
      {chapterId === "keywords" ? <KeywordDefinitions heading={text.keywords} /> : null}
      <RulesGuidePlayPrompt locale={locale} />
      <nav className="contents" aria-label={text.chapters}>
        {previous ? (
          <a href={getRulesGuidePath({ locale, chapterId: previous.id })} rel="prev">
            {text.previous}: {rulesGuidePages[previous.id][locale].title}
          </a>
        ) : null}
        {next ? (
          <a href={getRulesGuidePath({ locale, chapterId: next.id })} rel="next">
            {text.next}: {rulesGuidePages[next.id][locale].title}
          </a>
        ) : null}
      </nav>
      <RulesGuideChapterList locale={locale} currentId={chapterId} />
    </RulesGuideDocument>
  );
}

type KeywordDefinitionsParams = { heading: string };

function KeywordDefinitions({ heading }: KeywordDefinitionsParams) {
  const keywords = Object.entries(KEYWORD_GLOSSARY)
    .map(([key, entry]) => ({ name: getKeywordName(key), ...entry }))
    .sort((left, right) => left.name.localeCompare(right.name));
  return (
    <section aria-labelledby="keyword-list">
      <h2 id="keyword-list">{heading}</h2>
      <ul className="principles" lang="en">
        {keywords.map((keyword) => (
          <li key={keyword.name}>
            <h3>{keyword.name}</h3>
            <p>{keyword.reminder}</p>
            <small>
              <a href={getOfficialRuleUrl(keyword.rule)}>{keyword.rule}</a>
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}
