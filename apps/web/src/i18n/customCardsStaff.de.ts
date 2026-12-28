import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffDe: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "Notiz an den Autor (optional)",
  "customCards.staff.listing.title": "Listungsanfragen für Custom-Sets ({count})",
  "customCards.staff.listing.failed": "Die Listungsanfragen konnten nicht geladen werden",
  "customCards.staff.listing.empty": "Kein Set wartet auf eine Listungsentscheidung.",
  "customCards.staff.listing.requested": "Angefragt {date}",
  "customCards.staff.listing.approve": "Freigeben",
  "customCards.staff.listing.decline": "Ablehnen",
  "customCards.staff.reports.title": "Gemeldete Custom-Sets ({count})",
  "customCards.staff.reports.failed": "Die gemeldeten Sets konnten nicht geladen werden",
  "customCards.staff.reports.empty": "Kein Custom-Set hat offene Meldungen.",
  "customCards.staff.reports.olderBuild": "Ältere Version (Build {build})",
  "customCards.staff.reports.dismiss": "Meldungen verwerfen",
  "customCards.staff.reports.block": "Set sperren",
  "customCards.staff.reports.blockConfirm":
    "Dieses Set sperren? Der Autor kann es nicht mehr veröffentlichen oder teilen, und niemand sonst kann es öffnen.",
  "customCards.staff.reports.blockConfirmYes": "Ja, sperren",
};
