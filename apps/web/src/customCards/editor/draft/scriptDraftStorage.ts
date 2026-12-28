type CardTarget = { setId: string; cardNumber: number };

function getKey({ setId, cardNumber }: CardTarget): string {
  return `aegis.custom-card-script.${setId}.${cardNumber}`;
}

export const scriptDraftStorage = {
  read(target: CardTarget): string | null {
    try {
      return localStorage.getItem(getKey(target));
    } catch {
      return null;
    }
  },
  write({ text, ...target }: CardTarget & { text: string | null }): void {
    try {
      if (text === null) {
        localStorage.removeItem(getKey(target));
      } else {
        localStorage.setItem(getKey(target), text);
      }
    } catch {
      return;
    }
  },
};
