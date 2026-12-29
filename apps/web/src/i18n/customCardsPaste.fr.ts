import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteFr: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Coller des cartes",
  "cardLab.pasteCards.label": "Texte de vos cartes",
  "cardLab.pasteCards.hint":
    "Collez les cartes l’une après l’autre. Chaque carte commence par une ligne avec son coût et sa couleur, ou seulement sa couleur pour un Digi-Œuf.",
  "cardLab.pasteCards.tooLong": "Ce texte est trop long. Collez moins de cartes à la fois.",
  "cardLab.pasteCards.read": "Cartes lues : {count}",
  "cardLab.pasteCards.count": "Cartes à ajouter : {count}. Places libres dans ce set : {free}.",
  "cardLab.pasteCards.unread": "Lignes hors des cartes : {count}",
  "cardLab.pasteCards.unplaced": "Lignes non placées : {count}",
  "cardLab.pasteCards.missing": "Aegis ne peut pas ajouter cette carte. Il manque : {fields}",
  "cardLab.pasteCards.manualNote":
    "Les cartes avec un texte d’effet commencent en mode Manuel. Pour qu’Aegis exécute les effets, ouvrez la carte et allez à l’étape Effets.",
  "cardLab.pasteCards.imageNote":
    "Les nouvelles cartes n’ont pas encore d’image. Avant de publier, ouvrez chaque nouvelle carte et enregistrez-la.",
  "cardLab.pasteCards.tooMany": "Le set n’a pas assez de place pour toutes ces cartes. Cartes à écarter : {count}.",
  "cardLab.pasteCards.noRoom": "Aucune carte n’a été ajoutée. Places libres dans ce set : {count}.",
  "cardLab.pasteCards.refused":
    "Aucune carte n’a été ajoutée. « {name} » contient un texte ou une valeur non autorisés. Modifiez la carte ou écartez-la.",
  "cardLab.pasteCards.add": "Ajouter les cartes",
  "cardLab.pasteCards.added": "Cartes ajoutées : {count}",
};
