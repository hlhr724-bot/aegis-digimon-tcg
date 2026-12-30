export const ArtStatus = {
  EMPTY: { name: "EMPTY", value: "empty" },
  LOADING: { name: "LOADING", value: "loading" },
  UNAVAILABLE: { name: "UNAVAILABLE", value: "unavailable" },
  PREPARING: { name: "PREPARING", value: "preparing" },
  CHECKING: { name: "CHECKING", value: "checking" },
  UPLOAD_FAILED: { name: "UPLOAD_FAILED", value: "uploadFailed" },
  ACCEPTED: { name: "ACCEPTED", value: "accepted" },
} as const;

export type ArtStatus = (typeof ArtStatus)[keyof typeof ArtStatus]["value"];
