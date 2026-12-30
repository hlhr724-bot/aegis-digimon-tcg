export const CustomCardFactsProblemCode = {
  REQUIRED: { name: "REQUIRED", value: "required" },
  INVALID_TYPE: { name: "INVALID_TYPE", value: "invalid_type" },
  INVALID_VALUE: { name: "INVALID_VALUE", value: "invalid_value" },
  INVALID_CHARACTERS: { name: "INVALID_CHARACTERS", value: "invalid_characters" },
  TOO_LONG: { name: "TOO_LONG", value: "too_long" },
  TOO_MANY: { name: "TOO_MANY", value: "too_many" },
  OUT_OF_RANGE: { name: "OUT_OF_RANGE", value: "out_of_range" },
  DUPLICATE: { name: "DUPLICATE", value: "duplicate" },
  NOT_APPLICABLE: { name: "NOT_APPLICABLE", value: "not_applicable" },
  UNKNOWN_FIELD: { name: "UNKNOWN_FIELD", value: "unknown_field" },
} as const;

export type CustomCardFactsProblemCode =
  (typeof CustomCardFactsProblemCode)[keyof typeof CustomCardFactsProblemCode]["value"];
