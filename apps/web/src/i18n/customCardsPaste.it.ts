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
    "Aegis crea le immagini dopo aver aggiunto le carte. Tieni aperta questa pagina finché non sono pronte.",
  "cardLab.pasteCards.tooMany": "Il set non ha posto per tutte queste carte. Carte da escludere: {count}.",
  "cardLab.pasteCards.noRoom": "Nessuna carta è stata aggiunta. Posti liberi in questo set: {count}.",
  "cardLab.pasteCards.refused":
    "Nessuna carta è stata aggiunta. “{name}” ha un testo o un valore non consentito. Modifica la carta o escludila.",
  "cardLab.pasteCards.add": "Aggiungi carte",
  "cardLab.pasteCards.added": "Carte aggiunte: {count}",
  "cardLab.cardImages.title": "Crea le immagini delle carte",
  "cardLab.cardImages.running": "Aegis disegna ogni carta e salva la sua immagine. Tieni aperta questa pagina.",
  "cardLab.cardImages.progress": "{done} di {total}",
  "cardLab.cardImages.left":
    "Carte senza immagine: {count}. Queste carte sono salvate. Non puoi pubblicare o provare il set finché ogni carta non ha un'immagine. Per creare le immagini più tardi, seleziona “Crea le immagini delle carte” sopra l'elenco delle carte.",
  "cardLab.cardImages.continue": "Continua",
  "cardLab.cardImages.stop": "Interrompi e chiudi",
  "cardLab.cardImages.done": "Immagini delle carte create: {count}",
};
