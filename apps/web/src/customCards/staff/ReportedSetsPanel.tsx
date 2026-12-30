import { customCardsApi } from "@/customCards/api/customCardsApi";
import { ReportedSetItem } from "@/customCards/staff/ReportedSetItem";
import { StaffReviewPanel } from "@/customCards/staff/StaffReviewPanel";
import { Icons } from "@/design/icons";

const loadReports = () => customCardsApi.listReports().then(({ sets }) => sets);

export function ReportedSetsPanel() {
  return (
    <StaffReviewPanel
      load={loadReports}
      icon={Icons.Flag}
      titleKey="customCards.staff.reports.title"
      failedKey="customCards.staff.reports.failed"
      emptyKey="customCards.staff.reports.empty"
      renderItem={(reportedSet, { isReloading, onHandled, onConflict }) => (
        <ReportedSetItem
          reportedSet={reportedSet}
          isReloading={isReloading}
          onResolved={onHandled}
          onConflict={onConflict}
        />
      )}
    />
  );
}
