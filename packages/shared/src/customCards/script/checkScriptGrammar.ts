import { checkScriptText } from "#shared/customCards/script/checkScriptText";
import type { CustomScriptPath, CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import { findNearestValue } from "#shared/customCards/script/findNearestValue";
import { getOwnEntry } from "#shared/customCards/script/getOwnEntry";
import { getScriptVariantName } from "#shared/customCards/script/getScriptVariantName";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import { customScriptGrammar } from "#shared/customCards/script/customScriptGrammar";
import type { ScriptFamily, ScriptValueShape, ScriptVariant } from "#shared/customCards/script/ScriptGrammar";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

type CheckParams = { value: ScriptValue; shape: ScriptValueShape; path: CustomScriptPath };
type ObjectParams = { value: ScriptObject; familyName: string; path: CustomScriptPath };
type Reference = { name: string; path: CustomScriptPath };
type SetReferenceKind = "customKeyword" | "customToken";
type SetNames = Record<SetReferenceKind, readonly string[] | undefined>;

export interface ScriptNode {
  familyName: string;
  value: ScriptObject;
  path: CustomScriptPath;
}

function getExpectedTypes(shape: ScriptValueShape): string[] {
  const types: string[] = [];
  if (shape.number !== undefined) {
    types.push("number");
  }
  if (shape.text !== undefined || shape.values !== undefined) {
    types.push("text");
  }
  if (shape.booleans !== undefined) {
    types.push("boolean");
  }
  if (shape.nullable === true) {
    types.push("null");
  }
  if (shape.array !== undefined) {
    types.push("list");
  }
  if (shape.family !== undefined) {
    types.push("object");
  }
  return types;
}

function getVariantLabels({ family, prefix }: { family: ScriptFamily; prefix: string }): string[] {
  return Object.keys(family.variants)
    .filter((name) => name.startsWith(prefix))
    .map((name) => name.slice(prefix.length));
}

function createChecker() {
  const problems: CustomScriptProblem[] = [];
  const nodes: ScriptNode[] = [];
  const reads: Reference[] = [];
  const binds: string[] = [];
  const setReferences: (Reference & { kind: SetReferenceKind })[] = [];

  function suggest(params: { value: string; candidates: readonly string[] }): { suggestion?: string } {
    const suggestion = problems.length < customScriptLimits.reportedProblemsMax ? findNearestValue(params) : undefined;
    return suggestion === undefined ? {} : { suggestion };
  }

  function reportWrongType({ shape, path }: CheckParams): void {
    problems.push({
      code: CustomScriptProblemCode.WRONG_TYPE.value,
      path,
      expected: { types: getExpectedTypes(shape) },
    });
  }

  function checkString(params: CheckParams & { value: string }): void {
    const { value, shape, path } = params;
    if (shape.values?.includes(value) === true) {
      return;
    }
    if (shape.text !== undefined) {
      const { isValid, maxLength } = checkScriptText({ value, kind: shape.text });
      if (!isValid) {
        problems.push({ code: CustomScriptProblemCode.INVALID_TEXT.value, path, expected: { min: 1, max: maxLength } });
      }
      if (shape.text === "reads") {
        reads.push({ name: value, path });
      }
      if (shape.text === "binds") {
        binds.push(value);
      }
      if (shape.text === "customKeyword" || shape.text === "customToken") {
        setReferences.push({ kind: shape.text, name: value, path });
      }
      return;
    }
    if (shape.values === undefined) {
      reportWrongType(params);
      return;
    }
    problems.push({
      code: CustomScriptProblemCode.UNKNOWN_VALUE.value,
      path,
      expected: { values: shape.values },
      ...suggest({ value, candidates: shape.values }),
    });
  }

  function checkNumber(params: CheckParams & { value: number }): void {
    const { value, shape, path } = params;
    if (shape.number === undefined) {
      reportWrongType(params);
      return;
    }
    const { min, max } = shape.number;
    if (!Number.isInteger(value)) {
      problems.push({ code: CustomScriptProblemCode.NOT_A_WHOLE_NUMBER.value, path, expected: { min, max } });
    } else if (value < min || value > max) {
      problems.push({ code: CustomScriptProblemCode.OUT_OF_RANGE.value, path, expected: { min, max } });
    }
  }

  function checkBoolean(params: CheckParams & { value: boolean }): void {
    const { value, shape, path } = params;
    if (shape.booleans === undefined) {
      reportWrongType(params);
    } else if (!shape.booleans.includes(value)) {
      problems.push({
        code: CustomScriptProblemCode.UNKNOWN_VALUE.value,
        path,
        expected: { values: shape.booleans },
      });
    }
  }

  function checkList(params: CheckParams & { value: ScriptValue[] }): void {
    const { value, shape, path } = params;
    if (shape.array === undefined) {
      reportWrongType(params);
      return;
    }
    const { min, max, items } = shape.array;
    if (value.length < min || value.length > max) {
      problems.push({ code: CustomScriptProblemCode.WRONG_LENGTH.value, path, expected: { min, max } });
    }
    value.forEach((item, index) => checkValue({ value: item, shape: items, path: [...path, index] }));
  }

  function checkValue(params: CheckParams): void {
    const { value, shape, path } = params;
    if (typeof value === "string") {
      checkString({ ...params, value });
    } else if (typeof value === "number") {
      checkNumber({ ...params, value });
    } else if (typeof value === "boolean") {
      checkBoolean({ ...params, value });
    } else if (Array.isArray(value)) {
      checkList({ ...params, value });
    } else if (value !== null && shape.family !== undefined) {
      checkObject({ value, familyName: shape.family, path });
    } else if (value !== null || shape.nullable !== true) {
      reportWrongType(params);
    }
  }

  function reportUnknownVariant({ value, family, path }: ObjectParams & { family: ScriptFamily }): void {
    const discriminator = family.discriminator ?? "kind";
    const kind = getOwnEntry(value, discriminator);
    if (kind === undefined) {
      problems.push({ code: CustomScriptProblemCode.MISSING_KEY.value, path, expected: { keys: [discriminator] } });
      return;
    }
    if (typeof kind !== "string") {
      problems.push({
        code: CustomScriptProblemCode.WRONG_TYPE.value,
        path: [...path, discriminator],
        expected: { types: ["text"] },
      });
      return;
    }
    const refinement = family.refinements === undefined ? undefined : getOwnEntry(family.refinements, kind);
    if (refinement === undefined) {
      const kinds = [...new Set(getVariantLabels({ family, prefix: "" }).map((name) => name.split("/")[0] ?? name))];
      problems.push({
        code: CustomScriptProblemCode.UNKNOWN_KIND.value,
        path: [...path, discriminator],
        expected: { values: kinds },
        ...suggest({ value: kind, candidates: kinds }),
      });
      return;
    }
    const refined = getOwnEntry(value, refinement);
    if (refined === undefined) {
      problems.push({ code: CustomScriptProblemCode.MISSING_KEY.value, path, expected: { keys: [refinement] } });
      return;
    }
    const names = getVariantLabels({ family, prefix: `${kind}/` });
    if (typeof refined !== "string") {
      problems.push({
        code: CustomScriptProblemCode.WRONG_TYPE.value,
        path: [...path, refinement],
        expected: { types: ["text"], values: names },
      });
      return;
    }
    problems.push({
      code: CustomScriptProblemCode.UNKNOWN_VALUE.value,
      path: [...path, refinement],
      expected: { values: names },
      ...suggest({ value: refined, candidates: names }),
    });
  }

  function checkNeededKeys({
    value,
    variant,
    path,
  }: {
    value: ScriptObject;
    variant: ScriptVariant;
    path: CustomScriptPath;
  }): void {
    const missingBySet = (variant.needs ?? []).map((keys) => keys.filter((key) => !Object.hasOwn(value, key)));
    if (missingBySet.length === 0 || missingBySet.some((missing) => missing.length === 0)) {
      return;
    }
    const nearest = missingBySet.reduce((best, missing) => (missing.length < best.length ? missing : best));
    problems.push({ code: CustomScriptProblemCode.MISSING_KEY.value, path, expected: { keys: nearest } });
  }

  function checkObject(params: ObjectParams): void {
    const { value, familyName, path } = params;
    const family = getOwnEntry(customScriptGrammar.families, familyName);
    if (family === undefined) {
      throw new Error(`The script grammar has no family named ${familyName}`);
    }
    const variant = getOwnEntry(family.variants, getScriptVariantName({ family, value }));
    if (variant === undefined) {
      reportUnknownVariant({ ...params, family });
      return;
    }
    nodes.push({ familyName, value, path });
    for (const [key, entry] of Object.entries(value)) {
      const shape = getOwnEntry(variant.keys, key);
      if (shape === undefined) {
        const keys = Object.keys(variant.keys);
        problems.push({
          code: CustomScriptProblemCode.UNKNOWN_KEY.value,
          path: [...path, key],
          expected: { keys },
          ...suggest({ value: key, candidates: keys }),
        });
      } else {
        checkValue({ value: entry, shape, path: [...path, key] });
      }
    }
    checkNeededKeys({ value, variant, path });
  }

  function checkReferences(): void {
    const known = new Set([...binds, ...customScriptGrammar.builtInReferences]);
    for (const { name, path } of reads.filter((reference) => !known.has(reference.name))) {
      problems.push({
        code: CustomScriptProblemCode.UNKNOWN_REFERENCE.value,
        path,
        expected: { values: [...new Set(binds)] },
        ...suggest({ value: name, candidates: binds }),
      });
    }
  }

  function checkSetReferences(setNames: SetNames): void {
    for (const { kind, name, path } of setReferences) {
      const names = setNames[kind];
      if (names === undefined || names.includes(name)) {
        continue;
      }
      problems.push({
        code: CustomScriptProblemCode.UNKNOWN_REFERENCE.value,
        path,
        expected: { values: [...names] },
        ...suggest({ value: name, candidates: names }),
      });
    }
  }

  return { checkObject, checkReferences, checkSetReferences, problems, nodes };
}

type Params = { script: ScriptValue; keywordNames?: readonly string[]; tokenNames?: readonly string[] };
type Result = { problems: CustomScriptProblem[]; nodes: ScriptNode[] };

export function checkScriptGrammar({ script, keywordNames, tokenNames }: Params): Result {
  const { checkObject, checkReferences, checkSetReferences, problems, nodes } = createChecker();
  if (!isScriptObject(script)) {
    return {
      problems: [{ code: CustomScriptProblemCode.WRONG_TYPE.value, path: [], expected: { types: ["object"] } }],
      nodes,
    };
  }
  checkObject({ value: script, familyName: "CompiledCard", path: [] });
  checkReferences();
  checkSetReferences({ customKeyword: keywordNames, customToken: tokenNames });
  return { problems, nodes };
}
