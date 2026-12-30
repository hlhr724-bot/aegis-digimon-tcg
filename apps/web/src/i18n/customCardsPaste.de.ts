import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteDe: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Karten einfügen",
  "cardLab.pasteCards.label": "Text Ihrer Karten",
  "cardLab.pasteCards.hint":
    "Fügen Sie die Karten nacheinander ein. Jede Karte beginnt mit einer Zeile mit Kosten und Farbe, bei einem Digi-Ei nur mit der Farbe.",
  "cardLab.pasteCards.tooLong": "Dieser Text ist zu lang. Fügen Sie weniger Karten auf einmal ein.",
  "cardLab.pasteCards.read": "Gelesene Karten: {count}",
  "cardLab.pasteCards.count": "Karten zum Hinzufügen: {count}. Freie Plätze in diesem Set: {free}.",
  "cardLab.pasteCards.unread": "Zeilen, die Aegis nicht gelesen hat: {count}",
  "cardLab.pasteCards.unplaced": "Zeilen, die Aegis nicht zugeordnet hat: {count}",
  "cardLab.pasteCards.problems": "Karten mit Problemen: {count}",
  "cardLab.pasteCards.missing": "Aegis kann diese Karte nicht hinzufügen. Fehlt oder ist nicht erlaubt: {fields}",
  "cardLab.pasteCards.manualNote":
    "Karten mit Effekttext beginnen als Manuell. Damit Aegis die Effekte ausführt, öffnen Sie die Karte und gehen Sie zum Schritt Effekte.",
  "cardLab.pasteCards.imageNote":
    "Nachdem Sie die Karten hinzugefügt haben, erstellt Aegis die Kartenbilder. Lassen Sie diese Seite offen, bis sie fertig sind.",
  "cardLab.pasteCards.tooMany":
    "Dieses Set hat nicht genug Platz für alle diese Karten. Karten, die Sie weglassen müssen: {count}.",
  "cardLab.pasteCards.noRoom": "Aegis hat keine Karten hinzugefügt. Freie Plätze in diesem Set: {count}.",
  "cardLab.pasteCards.refused":
    "Aegis hat keine Karten hinzugefügt. „{name}“ enthält einen Text oder Wert, der nicht erlaubt ist. Ändern Sie die Karte oder lassen Sie sie weg.",
  "cardLab.pasteCards.add": "Karten hinzufügen",
  "cardLab.pasteCards.adding": "Karten werden hinzugefügt …",
  "cardLab.pasteCards.added": "Hinzugefügte Karten: {count}",
  "cardLab.cardImages.title": "Kartenbilder erstellen",
  "cardLab.cardImages.running": "Aegis zeichnet jede Karte und speichert ihr Bild. Lassen Sie diese Seite offen.",
  "cardLab.cardImages.progress": "{done} von {total}",
  "cardLab.cardImages.busy": "Der Server ist ausgelastet. Aegis wartet einige Sekunden und versucht es erneut.",
  "cardLab.cardImages.leftCount": "Karten ohne Bild: {count}",
  "cardLab.cardImages.stopped":
    "Aegis hat angehalten, weil {failed} Karten nacheinander fehlgeschlagen sind. Karten, die Aegis nicht versucht hat: {count}.",
  "cardLab.cardImages.left":
    "Ihre Karten sind gespeichert. Sie können dieses Set erst veröffentlichen oder testen, wenn jede Karte ein Bild hat. Um später weiterzumachen, wählen Sie „Kartenbilder erstellen“ über der Kartenliste.",
  "cardLab.cardImages.continue": "Weitermachen",
  "cardLab.cardImages.stop": "Anhalten und schließen",
  "cardLab.cardImages.done": "Erstellte Kartenbilder: {count}",
};
