import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteKo: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "카드 여러 장 붙여넣기",
  "cardLab.pasteCards.label": "카드 문구",
  "cardLab.pasteCards.hint":
    "카드를 차례로 이어서 붙여넣으세요. 각 카드는 코스트와 색이 있는 줄로 시작합니다. 디지타마는 색만으로 시작합니다.",
  "cardLab.pasteCards.tooLong": "문구가 너무 깁니다. 한 번에 붙여넣는 카드 수를 줄이세요.",
  "cardLab.pasteCards.read": "읽은 카드: {count}장",
  "cardLab.pasteCards.count": "추가할 카드: {count}장. 이 세트의 빈자리: {free}장.",
  "cardLab.pasteCards.unread": "Aegis가 읽지 못한 줄: {count}개",
  "cardLab.pasteCards.unplaced": "Aegis가 배치하지 못한 줄: {count}개",
  "cardLab.pasteCards.problems": "문제가 있는 카드: {count}장",
  "cardLab.pasteCards.missing": "Aegis가 이 카드를 추가할 수 없습니다. 빠졌거나 허용되지 않는 항목: {fields}",
  "cardLab.pasteCards.manualNote":
    "효과 문구가 있는 카드는 처음에 수동 상태로 추가됩니다. Aegis가 효과를 실행하게 하려면 카드를 열고 효과 단계로 이동하세요.",
  "cardLab.pasteCards.imageNote":
    "카드를 추가하면 Aegis가 카드 이미지를 만듭니다. 완료될 때까지 이 페이지를 열어 두세요.",
  "cardLab.pasteCards.tooMany": "이 세트에는 이 카드를 모두 넣을 자리가 없습니다. 제외할 카드: {count}장.",
  "cardLab.pasteCards.noRoom": "Aegis가 카드를 추가하지 않았습니다. 이 세트의 빈자리: {count}장.",
  "cardLab.pasteCards.refused":
    "Aegis가 카드를 추가하지 않았습니다. “{name}”에 허용되지 않는 문구나 값이 있습니다. 수정하거나 이 카드를 제외하세요.",
  "cardLab.pasteCards.add": "카드 추가",
  "cardLab.pasteCards.adding": "카드를 추가하는 중…",
  "cardLab.pasteCards.added": "추가한 카드: {count}장",
  "cardLab.cardImages.title": "카드 이미지 만들기",
  "cardLab.cardImages.running": "Aegis가 카드를 하나씩 그려 이미지를 저장하고 있습니다. 이 페이지를 열어 두세요.",
  "cardLab.cardImages.progress": "{total}장 중 {done}장",
  "cardLab.cardImages.busy": "서버가 혼잡합니다. Aegis가 몇 초 기다린 뒤 다시 시도합니다.",
  "cardLab.cardImages.leftCount": "이미지가 없는 카드: {count}장",
  "cardLab.cardImages.stopped":
    "카드 {failed}장이 연속으로 실패하여 Aegis가 작업을 중단했습니다. 시도하지 않은 카드: {count}장.",
  "cardLab.cardImages.left":
    "카드는 이미 저장되었습니다. 모든 카드에 이미지가 있어야 이 세트를 게시하거나 테스트할 수 있습니다. 나중에 마저 만들려면 카드 목록 위의 “카드 이미지 만들기”를 선택하세요.",
  "cardLab.cardImages.continue": "계속하기",
  "cardLab.cardImages.stop": "중지하고 닫기",
  "cardLab.cardImages.done": "만든 카드 이미지: {count}장",
};
