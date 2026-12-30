import { createContext } from "react";

export const FieldCopyLabelsContext = createContext<ReadonlyMap<string, string>>(new Map());
