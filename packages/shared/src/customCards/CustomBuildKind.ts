export const CustomBuildKind = {
  PREVIEW: { name: "PREVIEW", value: "preview" },
  PUBLISHED: { name: "PUBLISHED", value: "published" },
} as const;

export type CustomBuildKind = (typeof CustomBuildKind)[keyof typeof CustomBuildKind]["value"];
