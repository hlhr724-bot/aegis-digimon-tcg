import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffId: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "Catatan untuk pembuat (opsional)",
  "customCards.staff.listing.title": "Permintaan pendaftaran set kustom ({count})",
  "customCards.staff.listing.failed": "Tidak dapat memuat permintaan pendaftaran",
  "customCards.staff.listing.empty": "Tidak ada set yang menunggu keputusan pendaftaran.",
  "customCards.staff.listing.requested": "Diajukan {date}",
  "customCards.staff.listing.approve": "Setujui",
  "customCards.staff.listing.decline": "Tolak",
  "customCards.staff.reports.title": "Set kustom yang dilaporkan ({count})",
  "customCards.staff.reports.failed": "Tidak dapat memuat set yang dilaporkan",
  "customCards.staff.reports.empty": "Tidak ada set kustom dengan laporan terbuka.",
  "customCards.staff.reports.olderBuild": "Versi lama (build {build})",
  "customCards.staff.reports.dismiss": "Abaikan laporan",
  "customCards.staff.reports.block": "Blokir set",
  "customCards.staff.reports.blockConfirm":
    "Blokir set ini? Pembuatnya tidak dapat menerbitkan atau membagikannya, dan orang lain tidak bisa membukanya.",
  "customCards.staff.reports.blockConfirmYes": "Ya, blokir",
};
