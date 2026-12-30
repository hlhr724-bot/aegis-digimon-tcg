export const CustomCardsRouteError = {
  AUTHENTICATION_REQUIRED: { name: "AUTHENTICATION_REQUIRED", value: "authentication_required" },
  ADMIN_REQUIRED: { name: "ADMIN_REQUIRED", value: "admin_required" },
  TOO_MANY_REQUESTS: { name: "TOO_MANY_REQUESTS", value: "too_many_requests" },
  NSFW_IMAGE: { name: "NSFW_IMAGE", value: "nsfw_image" },
  MODERATION_UNAVAILABLE: { name: "MODERATION_UNAVAILABLE", value: "moderation_unavailable" },
} as const;

export type CustomCardsRouteError = (typeof CustomCardsRouteError)[keyof typeof CustomCardsRouteError]["value"];
