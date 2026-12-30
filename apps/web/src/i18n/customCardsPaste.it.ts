import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteIt: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Incolla carte",
  "cardLab.pasteCards.label": "Testo delle tue carte",
  "cardLab.pasteCards.hint":
    "Incolla le carte una dopo l'altra. Ogni carta inizia con una riga che ha il costo e il colore, o solo il colore per un Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Questo testo è troppo lungo. Incolla meno carte alla volta.",
  "cardLab.pasteCards.read": "Carte lette: {count}",
  "cardLab.pasteCards.count": "Carte da aggiungere: {count}. Posti liberi in questo set: {free}.",
  "cardLab.pasteCards.unread": "Righe che Aegis non ha letto: {count}",
  "cardLab.pasteCards.unplaced": "Righe che Aegis non ha collocato: {count}",
  "cardLab.pasteCards.problems": "Carte con problemi: {count}",
  "cardLab.pasteCards.missing": "Aegis non può aggiungere questa carta. Manca o non è consentito: {fields}",
  "cardLab.pasteCards.manualNote":
    "Le carte con testo dell'effetto iniziano come Manuale. Per far eseguire gli effetti ad Aegis, apri la carta e vai al passaggio Effetti.",
  "cardLab.pasteCards.imageNote":
    "Dopo aver aggiunto le carte, Aegis crea le loro immagini. Tieni aperta questa pagina finché non sono pronte.",
  "cardLab.pasteCards.tooMany": "Questo set non ha posto per tutte queste carte. Carte da escludere: {count}.",
  "cardLab.pasteCards.noRoom": "Aegis non ha aggiunto nessuna carta. Posti liberi in questo set: {count}.",
  "cardLab.pasteCards.refused":
    "Aegis non ha aggiunto nessuna carta. “{name}” ha un testo o un valore non consentito. Modifica la carta o escludila.",
  "cardLab.pasteCards.add": "Aggiungi carte",
  "cardLab.pasteCards.adding": "Aggiunta carte in corso…",
  "cardLab.pasteCards.added": "Carte aggiunte: {count}",
  "cardLab.cardImages.title": "Crea le immagini delle carte",
  "cardLab.cardImages.running":
    "Aegis sta disegnando ogni carta e salvando la sua immagine. Tieni aperta questa pagina.",
  "cardLab.cardImages.progress": "{done} di {total}",
  "cardLab.cardImages.busy": "Il server è occupato. Aegis aspetta qualche secondo e riprova.",
  "cardLab.cardImages.leftCount": "Carte senza immagine: {count}",
  "cardLab.cardImages.stopped":
    "Aegis si è fermato perché non è riuscito a completare {failed} carte di fila. Carte che non ha tentato: {count}.",
  "cardLab.cardImages.left":
    "Le tue carte sono salvate. Non puoi pubblicare o provare questo set finché ogni carta non ha un'immagine. Per finire più tardi, seleziona “Crea le immagini delle carte” sopra l'elenco delle carte.",
  "cardLab.cardImages.continue": "Continua",
  "cardLab.cardImages.stop": "Interrompi e chiudi",
  "cardLab.cardImages.done": "Immagini delle carte create: {count}",
};
