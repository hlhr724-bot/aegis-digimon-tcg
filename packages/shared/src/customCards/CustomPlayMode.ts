export const CustomPlayMode = {
  QUEUE: { name: "QUEUE", value: "queue", requiresScriptedCards: true },
  BOT: { name: "BOT", value: "bot", requiresScriptedCards: true },
  PRIVATE_AUTOMATIC: { name: "PRIVATE_AUTOMATIC", value: "private_automatic", requiresScriptedCards: true },
  PRIVATE_MANUAL: { name: "PRIVATE_MANUAL", value: "private_manual", requiresScriptedCards: false },
} as const;

export type CustomPlayMode = (typeof CustomPlayMode)[keyof typeof CustomPlayMode]["value"];
