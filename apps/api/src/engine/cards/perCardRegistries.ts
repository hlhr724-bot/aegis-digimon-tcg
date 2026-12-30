interface PerCardRegistry {
  delete(cardId: string): boolean;
}

export const perCardRegistries: PerCardRegistry[] = [];
