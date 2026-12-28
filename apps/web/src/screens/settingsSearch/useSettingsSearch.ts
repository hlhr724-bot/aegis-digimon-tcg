import { useLayoutEffect, useState } from "react";
import { normalizeSearchText } from "@/lib/normalizeSearchText";

type FilterParams = { content: HTMLElement; terms: readonly string[] };
type SearchParams = { content: HTMLElement | null; query: string };
type SearchResult = { hiddenSectionIds: readonly string[]; empty: boolean };

function filterSections({ content, terms }: FilterParams): SearchResult {
  const sections = [...content.querySelectorAll<HTMLElement>(".settings-card")];
  const matchesTerms = (text: string) => {
    const searchable = normalizeSearchText(text);
    return terms.every((term) => searchable.includes(term));
  };
  for (const section of sections) {
    const title = section.querySelector(".aegis-section-heading")?.textContent ?? "";
    const rows = [...section.querySelectorAll<HTMLElement>(".settings-list > *")];
    for (const row of rows) {
      const groupTitle = row.closest(".settings-group")?.querySelector(".settings-group__title")?.textContent ?? "";
      row.hidden = !matchesTerms(`${title} ${groupTitle} ${row.textContent}`);
    }
    for (const group of section.querySelectorAll<HTMLElement>(".settings-group")) {
      group.hidden = group.querySelector(".settings-list > :not([hidden])") === null;
    }
    section.hidden = rows.length > 0 ? rows.every((row) => row.hidden) : !matchesTerms(section.textContent ?? "");
  }
  const hiddenSectionIds = sections.filter((section) => section.hidden).map((section) => section.id);
  return { hiddenSectionIds, empty: hiddenSectionIds.length === sections.length };
}

export function useSettingsSearch({ content, query }: SearchParams): SearchResult {
  const [result, setResult] = useState<SearchResult>({ hiddenSectionIds: [], empty: false });
  useLayoutEffect(() => {
    if (!content) {
      return;
    }
    const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
    const search = () => setResult(filterSections({ content, terms }));
    search();
    if (terms.length === 0) {
      return;
    }
    const observer = new MutationObserver(search);
    observer.observe(content, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [content, query]);
  return result;
}
