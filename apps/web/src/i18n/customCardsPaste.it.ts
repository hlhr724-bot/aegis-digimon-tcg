import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteIt: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Incolla carte",
  "cardLab.pasteCards.label": "Testo delle tue carte",
  "cardLab.pasteCards.hint":
    "Incolla le carte una dopo l'altra. Ogni carta inizia con una riga che ha il costo e il colore, o solo il colore per un Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Questo testo è troppo lungo. Incolla meno carte alla volta.",
  "cardLab.pasteCards.read": "Carte lette: {count}",
  "cardLab.pasteCards.count": "Carte da aggiungere: {count}. Posti liberi in questo set: {free}.",
  "cardLab.pasteCards.unread": "Righe fuori dalle carte: {count}",
  "cardLab.pasteCards.unplaced": "Righe non collocate: {count}",
  "cardLab.pasteCards.missing": "Aegis non può aggiungere questa carta. Manca: {fields}",
  "cardLab.pasteCards.manualNote":
    "Le carte con testo dell'effetto iniziano come Manuale. Per far eseguire gli effetti ad Aegis, apri la carta e vai al passaggio Effetti.",
  "cardLab.pasteCards.imageNote":
    "Le nuove carte non hanno ancora un'immagine. Prima di pubblicare, apri e salva ogni nuova carta.",
  "cardLab.pasteCards.tooMany": "Il set non ha posto per tutte queste carte. Carte da escludere: {count}.",
  "cardLab.pasteCards.noRoom": "Nessuna carta è stata aggiunta. Posti liberi in questo set: {count}.",
  "cardLab.pasteCards.refused":
    "Nessuna carta è stata aggiunta. “{name}” ha un testo o un valore non consentito. Modifica la carta o escludila.",
  "cardLab.pasteCards.add": "Aggiungi carte",
  "cardLab.pasteCards.added": "Carte aggiunte: {count}",
};
