import { dictionaryCache } from "@/i18n/dictionaryCache";
import { en } from "@/i18n/en";
import type { Locale } from "@/i18n/locales";
import type { Dictionary } from "@/i18n/translationTypes";

type Params = { text: string; locale: Locale };

const MATCH_KEY = /^(game|overlay)\./;
const keysByDictionary = new WeakMap<Dictionary, Map<string, string>>();

export function findTranslationKey({ text, locale }: Params): string | undefined {
  const dictionary = dictionaryCache.get(locale) ?? en;
  let keys = keysByDictionary.get(dictionary);
  if (!keys) {
    const entries = Object.entries(dictionary);
    const matchEntries = entries.filter(([key]) => MATCH_KEY.test(key));
    keys = new Map([...entries, ...matchEntries].map(([key, value]) => [value, key]));
    keysByDictionary.set(dictionary, keys);
  }
  return keys.get(text);
}
