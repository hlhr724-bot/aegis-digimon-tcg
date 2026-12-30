import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffEs: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "Nota para el autor (opcional)",
  "customCards.staff.listing.title": "Solicitudes de listado de sets personalizados ({count})",
  "customCards.staff.listing.failed": "No se pudieron cargar las solicitudes de listado",
  "customCards.staff.listing.empty": "No hay sets esperando una decisión de listado.",
  "customCards.staff.listing.requested": "Solicitado {date}",
  "customCards.staff.listing.approve": "Aprobar",
  "customCards.staff.listing.decline": "Rechazar",
  "customCards.staff.reports.title": "Sets personalizados reportados ({count})",
  "customCards.staff.reports.failed": "No se pudieron cargar los sets reportados",
  "customCards.staff.reports.empty": "Ningún set personalizado tiene reportes abiertos.",
  "customCards.staff.reports.olderBuild": "Versión anterior (build {build})",
  "customCards.staff.reports.dismiss": "Descartar reportes",
  "customCards.staff.reports.block": "Bloquear set",
  "customCards.staff.reports.blockConfirm":
    "¿Bloquear este set? El autor no podrá publicarlo ni compartirlo, y nadie más podrá abrirlo.",
  "customCards.staff.reports.blockConfirmYes": "Sí, bloquearlo",
};
