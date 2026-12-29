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
    "カードを追加した後、Aegisがカード画像を作成します。完了するまでこのページを開いたままにしてください。",
  "cardLab.pasteCards.tooMany":
    "このセットにはすべてのカードを入れる空きがありません。外す必要があるカード：{count}枚。",
  "cardLab.pasteCards.noRoom": "カードは追加されませんでした。このセットの空き：{count}枚。",
  "cardLab.pasteCards.refused":
    "カードは追加されませんでした。「{name}」に使用できないテキストまたは値があります。修正するか、このカードを外してください。",
  "cardLab.pasteCards.add": "カードを追加",
  "cardLab.pasteCards.added": "追加したカード：{count}枚",
  "cardLab.cardImages.title": "カード画像を作成",
  "cardLab.cardImages.running":
    "Aegisがカードを1枚ずつ描いて画像を保存しています。このページを開いたままにしてください。",
  "cardLab.cardImages.progress": "{total}枚中{done}枚",
  "cardLab.cardImages.left":
    "画像がないカード：{count}枚。これらのカードは保存済みです。すべてのカードに画像がそろうまで、セットの公開やテストはできません。後で作成するには、カード一覧の上にある「カード画像を作成」を選んでください。",
  "cardLab.cardImages.continue": "続ける",
  "cardLab.cardImages.stop": "停止して閉じる",
  "cardLab.cardImages.done": "作成したカード画像：{count}枚",
};
