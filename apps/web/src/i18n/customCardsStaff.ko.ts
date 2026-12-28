import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffKo: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "작성자에게 남길 메모 (선택)",
  "customCards.staff.listing.title": "커스텀 세트 목록 등록 요청 ({count})",
  "customCards.staff.listing.failed": "목록 등록 요청을 불러오지 못했습니다",
  "customCards.staff.listing.empty": "목록 등록 결정을 기다리는 세트가 없습니다.",
  "customCards.staff.listing.requested": "{date} 요청됨",
  "customCards.staff.listing.approve": "승인",
  "customCards.staff.listing.decline": "거절",
  "customCards.staff.reports.title": "신고된 커스텀 세트 ({count})",
  "customCards.staff.reports.failed": "신고된 세트를 불러오지 못했습니다",
  "customCards.staff.reports.empty": "처리 대기 중인 신고가 있는 커스텀 세트가 없습니다.",
  "customCards.staff.reports.olderBuild": "이전 버전 (빌드 {build})",
  "customCards.staff.reports.dismiss": "신고 기각",
  "customCards.staff.reports.block": "세트 차단",
  "customCards.staff.reports.blockConfirm":
    "이 세트를 차단할까요? 작성자는 게시하거나 공유할 수 없으며, 다른 사람도 열 수 없게 됩니다.",
  "customCards.staff.reports.blockConfirmYes": "예, 차단합니다",
};
