import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";

export type RulesGuideText = {
  basePath: string;
  title: string;
  description: string;
  lede: string;
  navigation: string;
  chapters: string;
  play: string;
  playPrompt: string;
  previous: string;
  next: string;
  keywords: string;
  otherLanguage: string;
  skip: string;
  legal: string;
};

export const rulesGuideText: Readonly<Record<RulesGuideLocale, RulesGuideText>> = {
  en: {
    basePath: "/how-to-play/",
    title: "How to Play the Digimon Card Game",
    description:
      "Learn how to play the Digimon Card Game: memory, digivolution, attacks, security and keywords, with official rule numbers.",
    lede: "Read the Digimon TCG rules in plain language. Every topic names the official rule it explains.",
    navigation: "Main",
    chapters: "All chapters",
    play: "Play in your browser",
    playPrompt: "Practice these rules in a real game. Aegis is a free Digimon TCG simulator.",
    previous: "Previous",
    next: "Next",
    keywords: "Keyword list",
    otherLanguage: "Português",
    skip: "Skip to content",
    legal: "Aegis is an unofficial fan project. Bandai does not sponsor or endorse it.",
  },
  "pt-BR": {
    basePath: "/pt-br/como-jogar/",
    title: "Como Jogar Digimon Card Game",
    description:
      "Aprenda a jogar Digimon Card Game: memória, digievolução, ataques, segurança e palavras-chave, com os números das regras oficiais.",
    lede: "Leia as regras do Digimon TCG em linguagem simples. Cada tópico indica a regra oficial que explica.",
    navigation: "Principal",
    chapters: "Todos os capítulos",
    play: "Jogar no navegador",
    playPrompt: "Pratique estas regras em uma partida real. O Aegis é um simulador gratuito de Digimon TCG.",
    previous: "Anterior",
    next: "Próximo",
    keywords: "Lista de palavras-chave",
    otherLanguage: "English",
    skip: "Ir para o conteúdo",
    legal: "O Aegis é um projeto de fãs não oficial. A Bandai não o patrocina nem o endossa.",
  },
};
