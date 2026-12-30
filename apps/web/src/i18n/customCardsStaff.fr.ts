import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffFr: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "Note pour l’auteur (facultatif)",
  "customCards.staff.listing.title": "Demandes de référencement de sets personnalisés ({count})",
  "customCards.staff.listing.failed": "Impossible de charger les demandes de référencement",
  "customCards.staff.listing.empty": "Aucun set n’attend de décision de référencement.",
  "customCards.staff.listing.requested": "Demandé {date}",
  "customCards.staff.listing.approve": "Approuver",
  "customCards.staff.listing.decline": "Refuser",
  "customCards.staff.reports.title": "Sets personnalisés signalés ({count})",
  "customCards.staff.reports.failed": "Impossible de charger les sets signalés",
  "customCards.staff.reports.empty": "Aucun set personnalisé n’a de signalement ouvert.",
  "customCards.staff.reports.olderBuild": "Ancienne version (build {build})",
  "customCards.staff.reports.dismiss": "Classer les signalements",
  "customCards.staff.reports.block": "Bloquer le set",
  "customCards.staff.reports.blockConfirm":
    "Bloquer ce set ? L’auteur ne pourra ni le publier ni le partager, et personne d’autre ne pourra l’ouvrir.",
  "customCards.staff.reports.blockConfirmYes": "Oui, le bloquer",
};
