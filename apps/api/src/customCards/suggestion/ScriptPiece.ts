import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { ScriptRequirementKey } from "@aegis/shared/customCards/ScriptRequirementKey";

export type ScriptPiece = Pick<CompiledCard, "effects" | ScriptRequirementKey>;
