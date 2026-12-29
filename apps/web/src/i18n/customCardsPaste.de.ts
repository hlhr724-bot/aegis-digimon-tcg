import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteDe: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Karten einfügen",
  "cardLab.pasteCards.label": "Text Ihrer Karten",
  "cardLab.pasteCards.hint":
    "Fügen Sie die Karten nacheinander ein. Jede Karte beginnt mit einer Zeile mit Kosten und Farbe, bei einem Digi-Ei nur mit der Farbe.",
  "cardLab.pasteCards.tooLong": "Dieser Text ist zu lang. Fügen Sie weniger Karten auf einmal ein.",
  "cardLab.pasteCards.read": "Gelesene Karten: {count}",
  "cardLab.pasteCards.count": "Karten zum Hinzufügen: {count}. Freie Plätze in diesem Set: {free}.",
  "cardLab.pasteCards.unread": "Zeilen außerhalb der Karten: {count}",
  "cardLab.pasteCards.unplaced": "Nicht zugeordnete Zeilen: {count}",
  "cardLab.pasteCards.missing": "Aegis kann diese Karte nicht hinzufügen. Es fehlt: {fields}",
  "cardLab.pasteCards.manualNote":
    "Karten mit Effekttext beginnen als Manuell. Damit Aegis die Effekte ausführt, öffnen Sie die Karte und gehen Sie zum Schritt Effekte.",
  "cardLab.pasteCards.imageNote":
    "Aegis erstellt die Kartenbilder, nachdem die Karten hinzugefügt wurden. Lassen Sie diese Seite offen, bis sie fertig sind.",
  "cardLab.pasteCards.tooMany":
    "Das Set hat nicht genug Platz für alle diese Karten. Karten, die Sie weglassen müssen: {count}.",
  "cardLab.pasteCards.noRoom": "Es wurde keine Karte hinzugefügt. Freie Plätze in diesem Set: {count}.",
  "cardLab.pasteCards.refused":
    "Es wurde keine Karte hinzugefügt. „{name}“ enthält einen Text oder Wert, der nicht erlaubt ist. Ändern Sie die Karte oder lassen Sie sie weg.",
  "cardLab.pasteCards.add": "Karten hinzufügen",
  "cardLab.pasteCards.added": "Hinzugefügte Karten: {count}",
  "cardLab.cardImages.title": "Kartenbilder erstellen",
  "cardLab.cardImages.running": "Aegis zeichnet jede Karte und speichert ihr Bild. Lassen Sie diese Seite offen.",
  "cardLab.cardImages.progress": "{done} von {total}",
  "cardLab.cardImages.left":
    "Karten ohne Bild: {count}. Diese Karten sind gespeichert. Sie können das Set erst veröffentlichen oder testen, wenn jede Karte ein Bild hat. Um die Bilder später zu erstellen, wählen Sie „Kartenbilder erstellen“ über der Kartenliste.",
  "cardLab.cardImages.continue": "Weitermachen",
  "cardLab.cardImages.stop": "Anhalten und schließen",
  "cardLab.cardImages.done": "Erstellte Kartenbilder: {count}",
};
