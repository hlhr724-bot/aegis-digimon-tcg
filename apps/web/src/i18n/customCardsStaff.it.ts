import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffIt: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "Nota per l'autore (facoltativa)",
  "customCards.staff.listing.title": "Richieste di inserimento set personalizzati ({count})",
  "customCards.staff.listing.failed": "Impossibile caricare le richieste di inserimento",
  "customCards.staff.listing.empty": "Nessun set è in attesa di approvazione per l'elenco.",
  "customCards.staff.listing.requested": "Richiesto {date}",
  "customCards.staff.listing.approve": "Approva",
  "customCards.staff.listing.decline": "Rifiuta",
  "customCards.staff.reports.title": "Set personalizzati segnalati ({count})",
  "customCards.staff.reports.failed": "Impossibile caricare i set segnalati",
  "customCards.staff.reports.empty": "Nessun set personalizzato ha segnalazioni aperte.",
  "customCards.staff.reports.olderBuild": "Versione precedente (build {build})",
  "customCards.staff.reports.dismiss": "Archivia segnalazioni",
  "customCards.staff.reports.block": "Blocca set",
  "customCards.staff.reports.blockConfirm":
    "Bloccare questo set? L'autore non potrà pubblicarlo né condividerlo e nessun altro potrà aprirlo.",
  "customCards.staff.reports.blockConfirmYes": "Sì, bloccalo",
};
