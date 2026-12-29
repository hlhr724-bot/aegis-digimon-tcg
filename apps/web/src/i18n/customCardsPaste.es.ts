import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteEs: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Pegar cartas",
  "cardLab.pasteCards.label": "Texto de tus cartas",
  "cardLab.pasteCards.hint":
    "Pega las cartas una tras otra. Cada carta empieza con una línea que tiene su coste y su color, o solo el color si es un Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Este texto es demasiado largo. Pega menos cartas a la vez.",
  "cardLab.pasteCards.read": "Cartas leídas: {count}",
  "cardLab.pasteCards.count": "Cartas que se añadirán: {count}. Espacios libres en este set: {free}.",
  "cardLab.pasteCards.unread": "Líneas fuera de las cartas: {count}",
  "cardLab.pasteCards.unplaced": "Líneas sin ubicar: {count}",
  "cardLab.pasteCards.missing": "Aegis no puede añadir esta carta. Falta: {fields}",
  "cardLab.pasteCards.manualNote":
    "Las cartas con texto de efecto empiezan como Manual. Para que Aegis ejecute los efectos, abre la carta y ve al paso Efectos.",
  "cardLab.pasteCards.imageNote":
    "Aegis crea las imágenes después de añadir las cartas. Deja esta página abierta hasta que estén listas.",
  "cardLab.pasteCards.tooMany":
    "El set no tiene espacio para todas estas cartas. Cartas que debes dejar fuera: {count}.",
  "cardLab.pasteCards.noRoom": "No se añadió ninguna carta. Espacios libres en este set: {count}.",
  "cardLab.pasteCards.refused":
    "No se añadió ninguna carta. “{name}” tiene un texto o un valor que no está permitido. Cámbialo o deja la carta fuera.",
  "cardLab.pasteCards.add": "Añadir cartas",
  "cardLab.pasteCards.added": "Cartas añadidas: {count}",
  "cardLab.cardImages.title": "Crear imágenes de las cartas",
  "cardLab.cardImages.running": "Aegis dibuja cada carta y guarda su imagen. Deja esta página abierta.",
  "cardLab.cardImages.progress": "{done} de {total}",
  "cardLab.cardImages.left":
    "Cartas sin imagen: {count}. Estas cartas están guardadas. No puedes publicar ni probar el set hasta que todas las cartas tengan imagen. Para crear las imágenes más tarde, selecciona “Crear imágenes de las cartas” encima de la lista de cartas.",
  "cardLab.cardImages.continue": "Continuar",
  "cardLab.cardImages.stop": "Detener y cerrar",
  "cardLab.cardImages.done": "Imágenes de cartas creadas: {count}",
};
