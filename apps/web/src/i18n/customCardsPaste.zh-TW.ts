import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteZhTW: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "批次貼上卡牌",
  "cardLab.pasteCards.label": "卡牌文字",
  "cardLab.pasteCards.hint": "請依序貼上各張卡牌。每張卡牌的第一行要有費用和顏色；數碼蛋只需要顏色。",
  "cardLab.pasteCards.tooLong": "這段文字太長。請減少一次貼上的卡牌數量。",
  "cardLab.pasteCards.read": "已讀取的卡牌：{count} 張",
  "cardLab.pasteCards.count": "要新增的卡牌：{count} 張。此系列的空位：{free} 個。",
  "cardLab.pasteCards.unread": "Aegis 未能讀取的行：{count} 行",
  "cardLab.pasteCards.unplaced": "Aegis 未能歸類的行：{count} 行",
  "cardLab.pasteCards.problems": "有問題的卡牌：{count} 張",
  "cardLab.pasteCards.missing": "Aegis 無法新增這張卡牌。缺少或不允許的項目：{fields}",
  "cardLab.pasteCards.manualNote":
    "有效果文字的卡牌一開始是「手動」。要讓 Aegis 執行效果，請開啟卡牌並前往「效果」步驟。",
  "cardLab.pasteCards.imageNote": "新增卡牌後，Aegis 會產生卡牌圖片。請保持此頁面開啟，直到全部完成。",
  "cardLab.pasteCards.tooMany": "此系列放不下所有這些卡牌。需要排除的卡牌：{count} 張。",
  "cardLab.pasteCards.noRoom": "Aegis 沒有新增任何卡牌。此系列的空位：{count} 個。",
  "cardLab.pasteCards.refused": "Aegis 沒有新增任何卡牌。「{name}」含有不允許的文字或數值。請修改或排除這張卡牌。",
  "cardLab.pasteCards.add": "新增卡牌",
  "cardLab.pasteCards.adding": "正在新增卡牌…",
  "cardLab.pasteCards.added": "已新增的卡牌：{count} 張",
  "cardLab.cardImages.title": "產生卡牌圖片",
  "cardLab.cardImages.running": "Aegis 正在逐一繪製卡牌並儲存圖片。請保持此頁面開啟。",
  "cardLab.cardImages.progress": "{done} / {total}",
  "cardLab.cardImages.busy": "伺服器忙碌中。Aegis 會等待幾秒後重試。",
  "cardLab.cardImages.leftCount": "沒有圖片的卡牌：{count} 張",
  "cardLab.cardImages.stopped": "連續 {failed} 張卡牌失敗，Aegis 已停止。尚未嘗試的卡牌：{count} 張。",
  "cardLab.cardImages.left":
    "卡牌已儲存。所有卡牌都有圖片後，才能發布或測試此系列。若要稍後完成，請選擇卡牌清單上方的「產生卡牌圖片」。",
  "cardLab.cardImages.continue": "繼續",
  "cardLab.cardImages.stop": "停止並關閉",
  "cardLab.cardImages.done": "已產生的卡牌圖片：{count} 張",
};
