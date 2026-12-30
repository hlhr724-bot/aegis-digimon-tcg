import { InputSource } from "#shared/protocol/InputSource";

export function isInputSource(value: unknown): value is InputSource {
  return Object.values(InputSource).some((entry) => entry.value === value);
}
