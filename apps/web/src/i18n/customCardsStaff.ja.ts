import type { customCardsStaffEn } from "@/i18n/customCardsStaff.en";

export const customCardsStaffJa: Record<keyof typeof customCardsStaffEn, string> = {
  "customCards.staff.note": "作成者へのメモ（任意）",
  "customCards.staff.listing.title": "カスタムセットの掲載申請（{count}）",
  "customCards.staff.listing.failed": "掲載申請を読み込めませんでした",
  "customCards.staff.listing.empty": "掲載の審査待ちのセットはありません。",
  "customCards.staff.listing.requested": "{date}に申請",
  "customCards.staff.listing.approve": "承認",
  "customCards.staff.listing.decline": "却下",
  "customCards.staff.reports.title": "通報されたカスタムセット（{count}）",
  "customCards.staff.reports.failed": "通報されたセットを読み込めませんでした",
  "customCards.staff.reports.empty": "未対応の通報があるカスタムセットはありません。",
  "customCards.staff.reports.olderBuild": "古いバージョン（ビルド {build}）",
  "customCards.staff.reports.dismiss": "通報を却下",
  "customCards.staff.reports.block": "セットをブロック",
  "customCards.staff.reports.blockConfirm":
    "このセットをブロックしますか？作成者は公開や共有ができなくなり、他の人も開けなくなります。",
  "customCards.staff.reports.blockConfirmYes": "はい、ブロックします",
};
