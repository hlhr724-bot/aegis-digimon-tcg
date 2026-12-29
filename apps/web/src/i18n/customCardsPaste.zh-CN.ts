import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteZhCN: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "批量粘贴卡牌",
  "cardLab.pasteCards.label": "卡牌文字",
  "cardLab.pasteCards.hint": "请依次粘贴各张卡牌。每张卡牌的第一行要有费用和颜色；数码蛋只需要颜色。",
  "cardLab.pasteCards.tooLong": "这段文字太长。请减少一次粘贴的卡牌数量。",
  "cardLab.pasteCards.read": "已读取的卡牌：{count} 张",
  "cardLab.pasteCards.count": "要添加的卡牌：{count} 张。此系列的空位：{free} 个。",
  "cardLab.pasteCards.unread": "卡牌以外的行：{count} 行",
  "cardLab.pasteCards.unplaced": "未能归类的行：{count} 行",
  "cardLab.pasteCards.missing": "Aegis 无法添加这张卡牌。缺少：{fields}",
  "cardLab.pasteCards.manualNote": "有效果文字的卡牌一开始是“手动”。要让 Aegis 执行效果，请打开卡牌并进入“效果”步骤。",
  "cardLab.pasteCards.imageNote": "添加卡牌后，Aegis 会生成卡牌图片。请保持此页面打开，直到全部完成。",
  "cardLab.pasteCards.tooMany": "此系列放不下所有这些卡牌。需要排除的卡牌：{count} 张。",
  "cardLab.pasteCards.noRoom": "没有添加任何卡牌。此系列的空位：{count} 个。",
  "cardLab.pasteCards.refused": "没有添加任何卡牌。“{name}”含有不允许的文字或数值。请修改或排除这张卡牌。",
  "cardLab.pasteCards.add": "添加卡牌",
  "cardLab.pasteCards.added": "已添加的卡牌：{count} 张",
  "cardLab.cardImages.title": "生成卡牌图片",
  "cardLab.cardImages.running": "Aegis 正在逐一绘制卡牌并保存图片。请保持此页面打开。",
  "cardLab.cardImages.progress": "{done} / {total}",
  "cardLab.cardImages.left":
    "没有图片的卡牌：{count} 张。这些卡牌已保存。所有卡牌都有图片后，才能发布或测试此系列。若要稍后生成，请选择卡牌列表上方的“生成卡牌图片”。",
  "cardLab.cardImages.continue": "继续",
  "cardLab.cardImages.stop": "停止并关闭",
  "cardLab.cardImages.done": "已生成的卡牌图片：{count} 张",
};
