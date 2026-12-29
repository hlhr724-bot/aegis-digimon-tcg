import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteFr: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Coller des cartes",
  "cardLab.pasteCards.label": "Texte de vos cartes",
  "cardLab.pasteCards.hint":
    "Collez les cartes l’une après l’autre. Chaque carte commence par une ligne avec son coût et sa couleur, ou seulement sa couleur pour un Digi-Œuf.",
  "cardLab.pasteCards.tooLong": "Ce texte est trop long. Collez moins de cartes à la fois.",
  "cardLab.pasteCards.read": "Cartes lues : {count}",
  "cardLab.pasteCards.count": "Cartes à ajouter : {count}. Places libres dans ce set : {free}.",
  "cardLab.pasteCards.unread": "Lignes qu’Aegis n’a pas lues : {count}",
  "cardLab.pasteCards.unplaced": "Lignes qu’Aegis n’a pas placées : {count}",
  "cardLab.pasteCards.problems": "Cartes avec un problème : {count}",
  "cardLab.pasteCards.missing": "Aegis ne peut pas ajouter cette carte. Manquant ou non autorisé : {fields}",
  "cardLab.pasteCards.manualNote":
    "Les cartes avec un texte d’effet commencent en mode Manuel. Pour qu’Aegis exécute les effets, ouvrez la carte et allez à l’étape Effets.",
  "cardLab.pasteCards.imageNote":
    "Une fois les cartes ajoutées, Aegis crée leurs images. Gardez cette page ouverte jusqu’à ce qu’elles soient prêtes.",
  "cardLab.pasteCards.tooMany": "Ce set n’a pas assez de place pour toutes ces cartes. Cartes à écarter : {count}.",
  "cardLab.pasteCards.noRoom": "Aegis n’a ajouté aucune carte. Places libres dans ce set : {count}.",
  "cardLab.pasteCards.refused":
    "Aegis n’a ajouté aucune carte. « {name} » contient un texte ou une valeur non autorisés. Modifiez la carte ou écartez-la.",
  "cardLab.pasteCards.add": "Ajouter les cartes",
  "cardLab.pasteCards.adding": "Ajout des cartes…",
  "cardLab.pasteCards.added": "Cartes ajoutées : {count}",
  "cardLab.cardImages.title": "Créer les images des cartes",
  "cardLab.cardImages.running": "Aegis dessine chaque carte et enregistre son image. Gardez cette page ouverte.",
  "cardLab.cardImages.progress": "{done} sur {total}",
  "cardLab.cardImages.busy": "Le serveur est occupé. Aegis attend quelques secondes, puis fait une nouvelle tentative.",
  "cardLab.cardImages.leftCount": "Cartes sans image : {count}",
  "cardLab.cardImages.stopped":
    "Aegis s’est arrêté, car {failed} cartes de suite ont échoué. Cartes non essayées : {count}.",
  "cardLab.cardImages.left":
    "Vos cartes sont enregistrées. Vous ne pouvez ni publier ni tester ce set tant que toutes les cartes n’ont pas d’image. Pour terminer plus tard, sélectionnez « Créer les images des cartes » au-dessus de la liste des cartes.",
  "cardLab.cardImages.continue": "Continuer",
  "cardLab.cardImages.stop": "Arrêter et fermer",
  "cardLab.cardImages.done": "Images de cartes créées : {count}",
};
