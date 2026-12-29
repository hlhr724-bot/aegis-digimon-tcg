import { customCardsApi } from "@/customCards/api/customCardsApi";
import { ListingRequestItem } from "@/customCards/staff/ListingRequestItem";
import { StaffReviewPanel } from "@/customCards/staff/StaffReviewPanel";
import { Icons } from "@/design/icons";

const loadRequests = () => customCardsApi.listListingRequests().then(({ requests }) => requests);

export function ListingRequestsPanel() {
  return (
    <StaffReviewPanel
      load={loadRequests}
      icon={Icons.Globe}
      titleKey="customCards.staff.listing.title"
      failedKey="customCards.staff.listing.failed"
      emptyKey="customCards.staff.listing.empty"
      renderItem={(request, { onHandled }) => <ListingRequestItem request={request} onDecided={onHandled} />}
    />
  );
}
