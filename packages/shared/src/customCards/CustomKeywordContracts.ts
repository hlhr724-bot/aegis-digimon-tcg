import type { CardEffect } from "#shared/effects/ir/card";

export interface CustomKeywordContents {
  name: string;
  reminder: string;
  script: string | null;
}

export interface CustomKeyword extends CustomKeywordContents {
  keywordId: string;
}

export interface CustomBuildKeyword {
  keywordId: string;
  name: string;
  reminder: string;
  effects: CardEffect[];
}
