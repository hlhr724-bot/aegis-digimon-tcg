import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPastePtBR: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Colar cartas",
  "cardLab.pasteCards.label": "Texto das suas cartas",
  "cardLab.pasteCards.hint":
    "Cole as cartas uma após a outra. Cada carta começa com uma linha que tem o custo e a cor, ou só a cor no caso de um Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Este texto é longo demais. Cole menos cartas por vez.",
  "cardLab.pasteCards.read": "Cartas lidas: {count}",
  "cardLab.pasteCards.count": "Cartas a adicionar: {count}. Espaços livres neste set: {free}.",
  "cardLab.pasteCards.unread": "Linhas fora das cartas: {count}",
  "cardLab.pasteCards.unplaced": "Linhas não encaixadas: {count}",
  "cardLab.pasteCards.missing": "O Aegis não consegue adicionar esta carta. Falta: {fields}",
  "cardLab.pasteCards.manualNote":
    "Cartas com texto de efeito começam como Manual. Para o Aegis executar os efeitos, abra a carta e vá à etapa Efeitos.",
  "cardLab.pasteCards.imageNote":
    "O Aegis cria as imagens depois de adicionar as cartas. Deixe esta página aberta até elas ficarem prontas.",
  "cardLab.pasteCards.tooMany": "O set não tem espaço para todas estas cartas. Cartas a deixar de fora: {count}.",
  "cardLab.pasteCards.noRoom": "Nenhuma carta foi adicionada. Espaços livres neste set: {count}.",
  "cardLab.pasteCards.refused":
    "Nenhuma carta foi adicionada. “{name}” tem um texto ou valor que não é permitido. Mude a carta ou deixe-a de fora.",
  "cardLab.pasteCards.add": "Adicionar cartas",
  "cardLab.pasteCards.added": "Cartas adicionadas: {count}",
  "cardLab.cardImages.title": "Criar imagens das cartas",
  "cardLab.cardImages.running": "O Aegis desenha cada carta e salva a imagem. Deixe esta página aberta.",
  "cardLab.cardImages.progress": "{done} de {total}",
  "cardLab.cardImages.left":
    "Cartas sem imagem: {count}. Estas cartas estão salvas. Você só pode publicar ou testar o set quando todas as cartas tiverem imagem. Para criar as imagens depois, selecione “Criar imagens das cartas” acima da lista de cartas.",
  "cardLab.cardImages.continue": "Continuar",
  "cardLab.cardImages.stop": "Parar e fechar",
  "cardLab.cardImages.done": "Imagens de cartas criadas: {count}",
};
