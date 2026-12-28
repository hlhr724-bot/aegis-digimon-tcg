import type { RulesChapterId } from "@/learn/rules/rulesChapters";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";

type RulesGuidePageName = { slug: string; title: string };

export const rulesGuidePages: Readonly<Record<RulesChapterId, Readonly<Record<RulesGuideLocale, RulesGuidePageName>>>> =
  {
    goal: {
      en: { slug: "how-to-win", title: "How to Win a Digimon TCG Game" },
      "pt-BR": { slug: "como-vencer", title: "Como Vencer no Digimon TCG" },
    },
    deck: {
      en: { slug: "deck-building-rules", title: "Digimon TCG Deck Building Rules" },
      "pt-BR": { slug: "regras-de-deck", title: "Regras de Montagem de Deck no Digimon TCG" },
    },
    cardTypes: {
      en: { slug: "card-types", title: "Digimon TCG Card Types Explained" },
      "pt-BR": { slug: "tipos-de-carta", title: "Tipos de Carta do Digimon TCG" },
    },
    areas: {
      en: { slug: "game-areas", title: "Digimon TCG Game Areas Explained" },
      "pt-BR": { slug: "areas-de-jogo", title: "Áreas de Jogo do Digimon TCG" },
    },
    terminology: {
      en: { slug: "game-terms", title: "Digimon TCG Terms Explained" },
      "pt-BR": { slug: "termos-do-jogo", title: "Termos do Digimon TCG Explicados" },
    },
    setup: {
      en: { slug: "game-setup", title: "How to Set Up a Digimon TCG Game" },
      "pt-BR": { slug: "preparacao-da-partida", title: "Como Preparar uma Partida de Digimon TCG" },
    },
    turn: {
      en: { slug: "turn-phases", title: "Digimon TCG Turn Phases in Order" },
      "pt-BR": { slug: "fases-do-turno", title: "Fases do Turno no Digimon TCG" },
    },
    breeding: {
      en: { slug: "breeding-area", title: "How the Digimon TCG Breeding Area Works" },
      "pt-BR": { slug: "area-de-criacao", title: "Como Funciona a Área de Criação no Digimon TCG" },
    },
    memory: {
      en: { slug: "memory-gauge", title: "How Memory Works in the Digimon TCG" },
      "pt-BR": { slug: "memoria", title: "Como Funciona a Memória no Digimon TCG" },
    },
    playing: {
      en: { slug: "playing-cards", title: "Playing Cards, DigiXros and Assembly" },
      "pt-BR": { slug: "jogar-cartas", title: "Jogar Cartas, DigiXros e Assembly" },
    },
    digivolve: {
      en: { slug: "digivolution", title: "How to Digivolve in the Digimon TCG" },
      "pt-BR": { slug: "digievolucao", title: "Como Digievoluir no Digimon TCG" },
    },
    using: {
      en: { slug: "option-cards", title: "How to Use Option Cards in the Digimon TCG" },
      "pt-BR": { slug: "cartas-de-option", title: "Como Usar Cartas de Option no Digimon TCG" },
    },
    link: {
      en: { slug: "link-cards", title: "How Link Works in the Digimon TCG" },
      "pt-BR": { slug: "link", title: "Como Funciona o Link no Digimon TCG" },
    },
    attack: {
      en: { slug: "attacking", title: "How to Attack in the Digimon TCG" },
      "pt-BR": { slug: "ataques", title: "Como Atacar no Digimon TCG" },
    },
    blocking: {
      en: { slug: "blocker", title: "How Blocker Works in the Digimon TCG" },
      "pt-BR": { slug: "blocker", title: "Como Funciona o Blocker no Digimon TCG" },
    },
    security: {
      en: { slug: "security-checks", title: "Digimon TCG Security Checks Explained" },
      "pt-BR": { slug: "checagem-de-seguranca", title: "Checagem de Segurança no Digimon TCG" },
    },
    battles: {
      en: { slug: "battles-and-dp", title: "How Battles and DP Work in the Digimon TCG" },
      "pt-BR": { slug: "batalhas-e-dp", title: "Batalhas e DP no Digimon TCG" },
    },
    effects: {
      en: { slug: "effects-and-timing", title: "Digimon TCG Effects, Triggers and Timing" },
      "pt-BR": { slug: "efeitos-e-timing", title: "Efeitos, Disparos e Timing no Digimon TCG" },
    },
    keywords: {
      en: { slug: "keywords", title: "Digimon TCG Keywords List" },
      "pt-BR": { slug: "palavras-chave", title: "Lista de Palavras-chave do Digimon TCG" },
    },
    checks: {
      en: { slug: "rule-checks", title: "Digimon TCG Rule Checks Explained" },
      "pt-BR": { slug: "checagens-de-regra", title: "Checagens de Regra no Digimon TCG" },
    },
    other: {
      en: { slug: "advanced-rules", title: "Advanced Digimon TCG Rules and Loops" },
      "pt-BR": { slug: "regras-avancadas", title: "Regras Avançadas e Loops no Digimon TCG" },
    },
  };
