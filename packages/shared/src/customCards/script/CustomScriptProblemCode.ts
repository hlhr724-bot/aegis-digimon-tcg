export const CustomScriptProblemCode = {
  INVALID_JSON: { name: "INVALID_JSON", value: "invalid_json" },
  TOO_LARGE: { name: "TOO_LARGE", value: "too_large" },
  TOO_DEEP: { name: "TOO_DEEP", value: "too_deep" },
  TOO_MANY_PARTS: { name: "TOO_MANY_PARTS", value: "too_many_parts" },
  FORBIDDEN_KEY: { name: "FORBIDDEN_KEY", value: "forbidden_key" },
  DUPLICATE_KEY: { name: "DUPLICATE_KEY", value: "duplicate_key" },
  UNKNOWN_KEY: { name: "UNKNOWN_KEY", value: "unknown_key" },
  MISSING_KEY: { name: "MISSING_KEY", value: "missing_key" },
  UNKNOWN_KIND: { name: "UNKNOWN_KIND", value: "unknown_kind" },
  UNKNOWN_VALUE: { name: "UNKNOWN_VALUE", value: "unknown_value" },
  WRONG_TYPE: { name: "WRONG_TYPE", value: "wrong_type" },
  NOT_A_WHOLE_NUMBER: { name: "NOT_A_WHOLE_NUMBER", value: "not_a_whole_number" },
  OUT_OF_RANGE: { name: "OUT_OF_RANGE", value: "out_of_range" },
  WRONG_LENGTH: { name: "WRONG_LENGTH", value: "wrong_length" },
  INVALID_TEXT: { name: "INVALID_TEXT", value: "invalid_text" },
  UNKNOWN_REFERENCE: { name: "UNKNOWN_REFERENCE", value: "unknown_reference" },
  UNSUPPORTED_COMBINATION: { name: "UNSUPPORTED_COMBINATION", value: "unsupported_combination" },
  NOT_AVAILABLE: { name: "NOT_AVAILABLE", value: "not_available_for_custom_cards" },
  PATH_NOT_FOUND: { name: "PATH_NOT_FOUND", value: "path_not_found" },
} as const;

export type CustomScriptProblemCode = (typeof CustomScriptProblemCode)[keyof typeof CustomScriptProblemCode]["value"];
