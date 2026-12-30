export const CustomListingDecision = {
  APPROVE: { name: "APPROVE", value: "approve" },
  REJECT: { name: "REJECT", value: "reject" },
} as const;

export type CustomListingDecision = (typeof CustomListingDecision)[keyof typeof CustomListingDecision]["value"];
