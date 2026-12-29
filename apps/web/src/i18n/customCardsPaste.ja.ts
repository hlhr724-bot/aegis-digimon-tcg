import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteJa: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "カードをまとめて貼り付け",
  "cardLab.pasteCards.label": "カードのテキスト",
  "cardLab.pasteCards.hint":
    "カードを続けて貼り付けてください。各カードは、コストと色がある行で始めます。デジタマは色だけで始めます。",
  "cardLab.pasteCards.tooLong": "テキストが長すぎます。カードの枚数を減らして貼り付けてください。",
  "cardLab.pasteCards.read": "読み取ったカード：{count}枚",
  "cardLab.pasteCards.count": "追加するカード：{count}枚。このセットの空き：{free}枚。",
  "cardLab.pasteCards.unread": "カード以外の行：{count}行",
  "cardLab.pasteCards.unplaced": "振り分けられなかった行：{count}行",
  "cardLab.pasteCards.missing": "このカードは追加できません。不足している項目：{fields}",
  "cardLab.pasteCards.manualNote":
    "効果テキストがあるカードは「手動」で始まります。Aegisに効果を処理させるには、カードを開いて「効果」のステップに進んでください。",
  "cardLab.pasteCards.imageNote":
    "新しいカードにはまだカード画像がありません。公開する前に、新しいカードを1枚ずつ開いて保存してください。",
  "cardLab.pasteCards.tooMany":
    "このセットにはすべてのカードを入れる空きがありません。外す必要があるカード：{count}枚。",
  "cardLab.pasteCards.noRoom": "カードは追加されませんでした。このセットの空き：{count}枚。",
  "cardLab.pasteCards.refused":
    "カードは追加されませんでした。「{name}」に使用できないテキストまたは値があります。修正するか、このカードを外してください。",
  "cardLab.pasteCards.add": "カードを追加",
  "cardLab.pasteCards.added": "追加したカード：{count}枚",
};
