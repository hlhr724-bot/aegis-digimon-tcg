import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { ScriptRequirementKey } from "#api/customCards/suggestion/ScriptRequirementKey";

export type ScriptPiece = Pick<CompiledCard, "effects" | ScriptRequirementKey>;
