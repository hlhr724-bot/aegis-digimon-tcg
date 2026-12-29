import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPastePtBR: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Colar cartas",
  "cardLab.pasteCards.label": "Texto das suas cartas",
  "cardLab.pasteCards.hint":
    "Cole as cartas uma após a outra. Cada carta começa com uma linha que tem o custo e a cor, ou só a cor no caso de um Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Este texto é longo demais. Cole menos cartas por vez.",
  "cardLab.pasteCards.read": "Cartas lidas: {count}",
  "cardLab.pasteCards.count": "Cartas para adicionar: {count}. Espaços livres neste set: {free}.",
  "cardLab.pasteCards.unread": "Linhas que o Aegis não leu: {count}",
  "cardLab.pasteCards.unplaced": "Linhas que o Aegis não encaixou: {count}",
  "cardLab.pasteCards.problems": "Cartas com problema: {count}",
  "cardLab.pasteCards.missing": "O Aegis não pode adicionar esta carta. Faltando ou não permitido: {fields}",
  "cardLab.pasteCards.manualNote":
    "Cartas com texto de efeito começam como Manual. Para o Aegis executar os efeitos, abra a carta e vá para a etapa Efeitos.",
  "cardLab.pasteCards.imageNote":
    "Depois que você adicionar as cartas, o Aegis cria as imagens delas. Deixe esta página aberta até ficarem prontas.",
  "cardLab.pasteCards.tooMany": "Este set não tem espaço para todas estas cartas. Cartas para deixar de fora: {count}.",
  "cardLab.pasteCards.noRoom": "O Aegis não adicionou nenhuma carta. Espaços livres neste set: {count}.",
  "cardLab.pasteCards.refused":
    "O Aegis não adicionou nenhuma carta. “{name}” tem um texto ou valor que não é permitido. Mude a carta ou deixe-a de fora.",
  "cardLab.pasteCards.add": "Adicionar cartas",
  "cardLab.pasteCards.adding": "Adicionando cartas…",
  "cardLab.pasteCards.added": "Cartas adicionadas: {count}",
  "cardLab.cardImages.title": "Criar imagens das cartas",
  "cardLab.cardImages.running": "O Aegis está desenhando cada carta e salvando a imagem. Deixe esta página aberta.",
  "cardLab.cardImages.progress": "{done} de {total}",
  "cardLab.cardImages.busy": "O servidor está ocupado. O Aegis espera alguns segundos e tenta de novo.",
  "cardLab.cardImages.leftCount": "Cartas sem imagem: {count}",
  "cardLab.cardImages.stopped":
    "O Aegis parou porque {failed} cartas seguidas falharam. Cartas que ele não tentou: {count}.",
  "cardLab.cardImages.left":
    "Suas cartas estão salvas. Você só pode publicar ou testar este set quando todas as cartas tiverem imagem. Para terminar depois, selecione “Criar imagens das cartas” acima da lista de cartas.",
  "cardLab.cardImages.continue": "Continuar",
  "cardLab.cardImages.stop": "Parar e fechar",
  "cardLab.cardImages.done": "Imagens de cartas criadas: {count}",
};
