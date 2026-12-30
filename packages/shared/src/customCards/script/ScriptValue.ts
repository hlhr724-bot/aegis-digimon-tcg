export type ScriptValue = string | number | boolean | null | ScriptValue[] | ScriptObject;

export interface ScriptObject {
  [key: string]: ScriptValue;
}
