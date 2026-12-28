import { useCustomCardsConfiguration } from "@/customCards/configuration/useCustomCardsConfiguration";
import { ListingRequestsPanel } from "@/customCards/staff/ListingRequestsPanel";
import { ReportedSetsPanel } from "@/customCards/staff/ReportedSetsPanel";

export function CustomCardsStaffPanels() {
  const configuration = useCustomCardsConfiguration();
  return configuration?.canUse ? (
    <>
      <ListingRequestsPanel />
      <ReportedSetsPanel />
    </>
  ) : null;
}
