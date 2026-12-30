import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffPtBR: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "Nota para o autor (opcional)",
  "customCards.staff.listing.title": "Pedidos de listagem de sets customizados ({count})",
  "customCards.staff.listing.failed": "Não foi possível carregar os pedidos de listagem",
  "customCards.staff.listing.empty": "Nenhum set está aguardando decisão de listagem.",
  "customCards.staff.listing.requested": "Pedido em {date}",
  "customCards.staff.listing.approve": "Aprovar",
  "customCards.staff.listing.decline": "Recusar",
  "customCards.staff.reports.title": "Sets customizados denunciados ({count})",
  "customCards.staff.reports.failed": "Não foi possível carregar os sets denunciados",
  "customCards.staff.reports.empty": "Nenhum set customizado tem denúncias abertas.",
  "customCards.staff.reports.olderBuild": "Versão anterior (build {build})",
  "customCards.staff.reports.dismiss": "Dispensar denúncias",
  "customCards.staff.reports.block": "Bloquear set",
  "customCards.staff.reports.blockConfirm":
    "Bloquear este set? O autor não poderá publicá-lo nem compartilhá-lo, e ninguém mais poderá abri-lo.",
  "customCards.staff.reports.blockConfirmYes": "Sim, bloquear",
};
