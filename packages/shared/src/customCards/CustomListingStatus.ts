export const CustomListingStatus = {
  NONE: { name: "NONE", value: "none" },
  PENDING: { name: "PENDING", value: "pending" },
  APPROVED: { name: "APPROVED", value: "approved" },
  REJECTED: { name: "REJECTED", value: "rejected" },
} as const;

export type CustomListingStatus = (typeof CustomListingStatus)[keyof typeof CustomListingStatus]["value"];
